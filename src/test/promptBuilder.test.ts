import { describe, expect, it } from 'vitest'
import {
  MAX_ACTIVE_ERRORS,
  MAX_RELEVANT_COLLOCATIONS,
  buildVoiceBridgePrompt,
  buildWrittenStudioPrompt,
  selectActiveErrors,
  selectLearningCollocations,
} from '../services/promptBuilder'
import type { CollocationEntry, CompAIMemory, ErrorLedgerEntry } from '../types/memory'
import { buildDailyRecommendations } from '../services/sessionRecommender'
import { makeMemory } from './fixtures/memoryFixture'
import type { DeepPartial } from './fixtures/memoryFixture'

function ledgerEntry(overrides: Partial<ErrorLedgerEntry> = {}): ErrorLedgerEntry {
  return {
    id: 'entry',
    category: 'grammar',
    pattern: 'pattern',
    correction: 'correction',
    occurrences: 1,
    status: 'active',
    last_seen: '2026-12-01',
    ...overrides,
  }
}

function collocation(overrides: Partial<CollocationEntry> = {}): CollocationEntry {
  return {
    id: 'collocation',
    expression: 'expression',
    meaning: 'meaning',
    status: 'learning',
    ...overrides,
  }
}

describe('memory fixture', () => {
  it('builds a deterministic language pair', () => {
    const memory = makeMemory()
    expect(memory.language_config.native_language).toEqual({
      code: 'es',
      label: 'Español',
      direction: 'ltr',
    })
    expect(memory.language_config.target_language).toEqual({
      code: 'de-DE',
      label: 'Deutsch',
      direction: 'ltr',
    })
  })

  it('ships one active error, one resolved error, one learning and one mastered collocation', () => {
    const memory = makeMemory()
    expect(memory.error_ledger).toHaveLength(2)
    expect(memory.error_ledger.map((entry) => entry.status)).toEqual(['active', 'resolved'])
    expect(memory.collocations).toHaveLength(2)
    expect(memory.collocations.map((entry) => entry.status)).toEqual(['learning', 'mastered'])
  })

  it('deep-freezes the record, its collections and each entry', () => {
    const memory = makeMemory()
    expect(Object.isFrozen(memory)).toBe(true)
    expect(Object.isFrozen(memory.language_config)).toBe(true)
    expect(Object.isFrozen(memory.error_ledger)).toBe(true)
    expect(Object.isFrozen(memory.collocations)).toBe(true)
    for (const entry of memory.error_ledger) {
      expect(Object.isFrozen(entry)).toBe(true)
    }
    for (const entry of memory.collocations) {
      expect(Object.isFrozen(entry)).toBe(true)
    }
  })

  it('applies overrides deterministically before freezing', () => {
    const first = makeMemory({
      pedagogy_config: { domain_context: 'software engineering' },
      learner_profile: { focus_areas: ['pronunciation', 'fluency'] },
    })
    const second = makeMemory({
      pedagogy_config: { domain_context: 'software engineering' },
      learner_profile: { focus_areas: ['pronunciation', 'fluency'] },
    })
    expect(first).toEqual(second)
    expect(first.pedagogy_config.domain_context).toBe('software engineering')
    expect(first.pedagogy_config.register).toBe('formal')
    expect(first.learner_profile.focus_areas).toEqual(['pronunciation', 'fluency'])
    expect(Object.isFrozen(first.pedagogy_config)).toBe(true)
  })
})

describe('prompt selection rules', () => {
  it('exposes the contractual limits', () => {
    expect(MAX_ACTIVE_ERRORS).toBe(5)
    expect(MAX_RELEVANT_COLLOCATIONS).toBe(5)
  })

  it('orders active errors by occurrences, last_seen and id', () => {
    const memory = makeMemory({
      error_ledger: [
        ledgerEntry({ id: 'e-a', occurrences: 7, last_seen: '2026-12-01' }),
        ledgerEntry({ id: 'e-b', occurrences: 7, last_seen: '2026-12-05' }),
        ledgerEntry({ id: 'e-c', occurrences: 7, last_seen: '2026-12-05' }),
        ledgerEntry({ id: 'e-d', occurrences: 2, last_seen: '2026-12-10' }),
        ledgerEntry({ id: 'e-z', occurrences: 99, status: 'resolved' }),
      ],
    })
    expect(selectActiveErrors(memory).map((entry) => entry.id)).toEqual([
      'e-b',
      'e-c',
      'e-a',
      'e-d',
    ])
  })

  it('returns exactly five of six active errors', () => {
    const memory = makeMemory({
      error_ledger: Array.from({ length: 6 }, (_, index) =>
        ledgerEntry({ id: `e-${index}`, occurrences: 6 - index }),
      ),
    })
    const selected = selectActiveErrors(memory)
    expect(selected).toHaveLength(5)
    expect(selected.map((entry) => entry.id)).toEqual(['e-0', 'e-1', 'e-2', 'e-3', 'e-4'])
  })

  it('selects learning collocations in stored order and excludes mastered ones', () => {
    const memory = makeMemory({
      collocations: [
        collocation({ id: 'c-0', status: 'mastered' }),
        collocation({ id: 'c-1' }),
        collocation({ id: 'c-2' }),
        collocation({ id: 'c-3' }),
        collocation({ id: 'c-4' }),
        collocation({ id: 'c-5' }),
        collocation({ id: 'c-6' }),
      ],
    })
    const selected = selectLearningCollocations(memory)
    expect(selected).toHaveLength(5)
    expect(selected.map((entry) => entry.id)).toEqual(['c-1', 'c-2', 'c-3', 'c-4', 'c-5'])
  })

  it('does not throw on, or mutate, a frozen record', () => {
    const memory = makeMemory({
      error_ledger: Array.from({ length: 8 }, (_, index) =>
        ledgerEntry({ id: `f-${index}`, occurrences: 8 - index }),
      ),
    })
    const snapshot = structuredClone(memory)
    expect(() => selectActiveErrors(memory)).not.toThrow()
    expect(() => selectLearningCollocations(memory)).not.toThrow()
    expect(memory).toEqual(snapshot)
  })
})

function promptHeaders(prompt: string): string[] {
  return [...prompt.matchAll(/^## (.+)$/gm)].map((match) => match[1] ?? '')
}

function sectionBody(prompt: string, title: string): string {
  const marker = `## ${title}\n`
  const start = prompt.indexOf(marker)
  if (start === -1) return ''
  const bodyStart = start + marker.length
  const next = prompt.indexOf('\n\n## ', bodyStart)
  return next === -1 ? prompt.slice(bodyStart) : prompt.slice(bodyStart, next)
}

describe('written studio prompt — structure and shared context', () => {
  it('emits the eight headers in the declared order', () => {
    expect(promptHeaders(buildWrittenStudioPrompt(makeMemory()))).toEqual([
      'Role',
      'Language pair',
      'Learner profile',
      'Pedagogy',
      'Active error priorities',
      'Relevant collocations',
      'Correction policy',
      'Response contract',
    ])
  })

  it('names both languages and the reply/explanation languages', () => {
    const prompt = buildWrittenStudioPrompt(makeMemory())
    expect(prompt).toContain('es')
    expect(prompt).toContain('Español')
    expect(prompt).toContain('de-DE')
    expect(prompt).toContain('Deutsch')
    expect(prompt).toMatch(/direction:\s*ltr/)
    expect(prompt).toMatch(/reply in (the )?target language/i)
    expect(prompt).toMatch(/explanation in (the )?native language/i)
  })

  it('renders the learner profile values', () => {
    const prompt = buildWrittenStudioPrompt(
      makeMemory({
        learner_profile: { current_level: 'B1', target_level: 'C1', focus_areas: ['grammar', 'fluency'] },
      }),
    )
    expect(prompt).toContain('B1')
    expect(prompt).toContain('C1')
    expect(prompt).toContain('grammar, fluency')
  })

  it('renders the pedagogy values verbatim', () => {
    const prompt = buildWrittenStudioPrompt(
      makeMemory({
        pedagogy_config: {
          register: 'casual',
          strictness: 'balanced',
          domain_context: 'software engineering',
        },
      }),
    )
    expect(prompt).toContain('casual')
    expect(prompt).toContain('balanced')
    expect(prompt).toContain('software engineering')
  })

  it('renders explicit empty states for focus areas and domain', () => {
    const prompt = buildWrittenStudioPrompt(
      makeMemory({
        learner_profile: { focus_areas: [] },
        pedagogy_config: { domain_context: '' },
      }),
    )
    expect(prompt).toContain('No focus areas are configured; use the language pair and levels only.')
    expect(prompt).toContain(
      'No specialised domain is configured: forbid domain_precision corrections.',
    )
  })
})

describe('written studio prompt — priorities and collocations', () => {
  it('renders the top five active errors with every field and framing', () => {
    const prompt = buildWrittenStudioPrompt(
      makeMemory({
        error_ledger: Array.from({ length: 6 }, (_, index) =>
          ledgerEntry({
            id: `e-${index}`,
            category: 'grammar',
            pattern: `pattern-${index}`,
            correction: `correction-${index}`,
            occurrences: 6 - index,
            last_seen: `2026-12-0${index + 1}`,
          }),
        ),
      }),
    )
    for (let index = 0; index < 5; index += 1) {
      expect(prompt).toContain(`pattern-${index}`)
      expect(prompt).toContain(`correction-${index}`)
      expect(prompt).toContain(`occurrences: ${6 - index}`)
      expect(prompt).toContain(`recorded 2026-12-0${index + 1}`)
    }
    expect(prompt).toContain('category: grammar')
    expect(prompt).not.toContain('pattern-5')
    expect(prompt).toMatch(/priorities to watch/i)
    expect(prompt).toMatch(/not as text to quote/i)
  })

  it('never renders a resolved error', () => {
    const prompt = buildWrittenStudioPrompt(makeMemory())
    expect(prompt).not.toContain('das Tor')
    expect(prompt).not.toContain('err-resolved-1')
  })

  it('renders learning collocations and hides mastered ones', () => {
    const prompt = buildWrittenStudioPrompt(makeMemory())
    expect(prompt).toContain('ins Kino gehen — ir al cine')
    expect(prompt).not.toContain('auf jeden Fall')
    expect(prompt).toContain('Reuse them naturally as expressions')
  })

  it('renders explicit empty states for an empty or all-resolved ledger', () => {
    const empty = buildWrittenStudioPrompt(makeMemory({ error_ledger: [] }))
    expect(empty).toContain('No active errors are recorded.')

    const resolved = buildWrittenStudioPrompt(
      makeMemory({
        error_ledger: [ledgerEntry({ status: 'resolved', pattern: 'resolved-only' })],
      }),
    )
    expect(resolved).toContain('No active errors are recorded.')
    expect(resolved).not.toContain('resolved-only')
  })

  it('renders the explicit empty state when no collocation is learning', () => {
    const empty = buildWrittenStudioPrompt(makeMemory({ collocations: [] }))
    expect(empty).toContain('No collocations are in learning.')

    const mastered = buildWrittenStudioPrompt(
      makeMemory({
        collocations: [collocation({ status: 'mastered', expression: 'mastered-only' })],
      }),
    )
    expect(mastered).toContain('No collocations are in learning.')
    expect(mastered).not.toContain('mastered-only')
  })

  it('renders the first five learning collocations in stored order', () => {
    const prompt = buildWrittenStudioPrompt(
      makeMemory({
        collocations: Array.from({ length: 6 }, (_, index) =>
          collocation({
            id: `c-${index}`,
            expression: `expression-${index}`,
            meaning: `meaning-${index}`,
          }),
        ),
      }),
    )
    for (let index = 0; index < 5; index += 1) {
      expect(prompt).toContain(`expression-${index} — meaning-${index}`)
    }
    expect(prompt).not.toContain('expression-5')
  })
})

describe('written studio prompt — correction policy', () => {
  const policy = (strictness: 'lenient' | 'balanced' | 'strict', domainContext = '') =>
    sectionBody(
      buildWrittenStudioPrompt(
        makeMemory({ pedagogy_config: { strictness, domain_context: domainContext } }),
      ),
      'Correction policy',
    )

  it('defines exactly the three tiers', () => {
    const body = policy('balanced')
    expect(body).toContain('grammar')
    expect(body).toContain('structural correctness')
    expect(body).toContain('naturalness')
    expect(body).toContain('idiomatic or native-like')
    expect(body).toContain('domain_precision')
    expect(body).toContain('accuracy inside the configured domain')
  })

  it.each([
    [
      'lenient',
      'Correct only grammar problems that block meaning; at most one item; include brief encouragement.',
    ],
    [
      'balanced',
      'Correct grammar and naturalness when meaning is clear; skip cosmetic issues.',
    ],
    [
      'strict',
      'Correct grammar, naturalness, and domain precision, including minor naturalness issues.',
    ],
  ] as const)('renders exactly the %s policy', (strictness, expected) => {
    const body = policy(strictness, 'software engineering')
    expect(body).toContain(expected)
  })

  it('forbids domain_precision when no domain is configured', () => {
    const body = policy('strict', '')
    expect(body).toContain('domain_precision corrections are forbidden')
  })

  it('permits domain_precision and keeps the domain verbatim when configured', () => {
    const body = policy('strict', 'software engineering')
    expect(body).toContain('software engineering')
    expect(body).toContain('domain_precision corrections are permitted')
  })

  it('names no model vendor', () => {
    const body = policy('balanced')
    for (const vendor of [
      'openai',
      'anthropic',
      'gemini',
      'mistral',
      'cohere',
      'groq',
      'ollama',
      'deepseek',
    ]) {
      expect(body.toLowerCase()).not.toContain(vendor)
    }
  })
})

describe('written studio prompt — response contract', () => {
  const body = sectionBody(buildWrittenStudioPrompt(makeMemory()), 'Response contract')

  it('requires exactly one bare JSON object without prose or fence', () => {
    expect(body).toMatch(/exactly one bare JSON object/i)
    expect(body).toMatch(/no surrounding prose/i)
    expect(body).toMatch(/no markdown fence/i)
  })

  it('carries the full response skeleton', () => {
    for (const key of [
      'reply',
      'corrections',
      'memory_updates',
      'original',
      'corrected',
      'tier',
      'explanation',
      'new_errors',
      'category',
      'pattern',
      'correction',
      'suggested_collocations',
      'expression',
      'meaning',
    ]) {
      expect(body).toContain(`"${key}"`)
    }
  })

  it('states that the arrays may be empty', () => {
    expect(body).toContain('corrections, new_errors, and suggested_collocations arrays may be empty')
  })

  it('limits memory updates to genuinely new items', () => {
    expect(body).toMatch(/genuinely new errors/i)
    expect(body).toMatch(/newly useful collocations/i)
    expect(body).toMatch(/do not rewrite the full ledger/i)
  })

  it('leaves no unresolved placeholder', () => {
    expect(body).not.toContain('{{')
  })
})

describe('written studio prompt — determinism and purity', () => {
  const VENDORS = [
    'openai',
    'anthropic',
    'gemini',
    'mistral',
    'cohere',
    'groq',
    'ollama',
    'deepseek',
  ]

  it('produces byte-identical output on repeated calls', () => {
    const memory = makeMemory()
    expect(buildWrittenStudioPrompt(memory)).toBe(buildWrittenStudioPrompt(memory))
  })

  it('contains no template markers or unresolved placeholders', () => {
    const prompt = buildWrittenStudioPrompt(makeMemory())
    for (const marker of ['{{', '}}', '[TODO]', 'TBD', 'FIXME']) {
      expect(prompt).not.toContain(marker)
    }
  })

  it('names no model vendor', () => {
    const prompt = buildWrittenStudioPrompt(makeMemory()).toLowerCase()
    for (const vendor of VENDORS) {
      expect(prompt).not.toContain(vendor)
    }
  })

  it('does not leak a hardcoded language name from another record', () => {
    const prompt = buildWrittenStudioPrompt(
      makeMemory({
        language_config: {
          native_language: { code: 'en-US', label: 'English (US)', direction: 'ltr' },
          target_language: { code: 'fr-FR', label: 'Français', direction: 'ltr' },
        },
        learner_profile: { focus_areas: ['pronunciation'] },
      }),
    )
    expect(prompt).toContain('English (US)')
    expect(prompt).toContain('Français')
    expect(prompt).not.toContain('Español')
    expect(prompt).not.toContain('Deutsch')
  })

  it('does not mutate the frozen input record', () => {
    const memory = makeMemory()
    const snapshot = structuredClone(memory)
    buildWrittenStudioPrompt(memory)
    expect(memory).toEqual(snapshot)
  })

  it('keeps selector output stable across calls', () => {
    const memory = makeMemory()
    expect(selectActiveErrors(memory)).toEqual(selectActiveErrors(memory))
    expect(selectLearningCollocations(memory)).toEqual(selectLearningCollocations(memory))
  })

  it.each([
    ['empty ledger', makeMemory({ error_ledger: [] })],
    [
      'tie-break',
      makeMemory({
        error_ledger: [
          ledgerEntry({ id: 't-a', occurrences: 7, last_seen: '2026-12-01' }),
          ledgerEntry({ id: 't-b', occurrences: 7, last_seen: '2026-12-05' }),
          ledgerEntry({ id: 't-c', occurrences: 7, last_seen: '2026-12-05' }),
        ],
      }),
    ],
    [
      'six active errors',
      makeMemory({
        error_ledger: Array.from({ length: 6 }, (_, index) =>
          ledgerEntry({ id: `s-${index}`, occurrences: 6 - index }),
        ),
      }),
    ],
    ['empty domain', makeMemory({ pedagogy_config: { domain_context: '' } })],
    [
      'rtl target',
      makeMemory({
        language_config: {
          target_language: { code: 'ar-SA', label: 'العربية', direction: 'rtl' },
        },
      }),
    ],
  ])('matches the golden snapshot for %s', (_label, memory) => {
    expect(buildWrittenStudioPrompt(memory)).toMatchSnapshot()
  })
})

function englishMemory(overrides: DeepPartial<CompAIMemory> = {}): CompAIMemory {
  return makeMemory({
    language_config: {
      native_language: { code: 'es', label: 'Español', direction: 'ltr' },
      target_language: { code: 'en-US', label: 'English (US)', direction: 'ltr' },
    },
    learner_profile: { focus_areas: ['pronunciation', 'fluency'] },
    error_ledger: [
      ledgerEntry({
        id: 'en-active',
        category: 'grammar',
        pattern: 'I have went',
        correction: 'I went',
        occurrences: 4,
        last_seen: '2026-12-10',
      }),
    ],
    collocations: [collocation({ expression: 'take a photo', meaning: 'hacer una foto' })],
    ...overrides,
  })
}

function englishRecommendation(memory: CompAIMemory) {
  const [recommendation] = buildDailyRecommendations(memory)
  if (recommendation === undefined) throw new Error('missing recommendation')
  return recommendation
}

describe('voice bridge prompt — en-US target-language isolation', () => {
  const memory = englishMemory()
  const prompt = buildVoiceBridgePrompt(memory)

  it('emits the twelve target-language headers in the declared order', () => {
    expect(promptHeaders(prompt)).toEqual([
      'Accent and language lock',
      'Opening move',
      'Role',
      'Target language',
      'Learner profile',
      'Pedagogy',
      'Active error priorities',
      'Conversational pacing',
      'Oral correction policy',
      'Pronunciation and prosody focus',
      'Portability',
      'Session close and debrief block',
    ])
  })

  it('contains no native-language code, label, instruction or collocation meaning', () => {
    expect(prompt).not.toContain('Español')
    expect(prompt).not.toContain('Native language')
    expect(prompt).not.toContain('native language')
    expect(prompt).not.toContain('hacer una foto')
    expect(prompt).not.toMatch(/explanation in (the )?native language/i)
    expect(prompt).not.toMatch(/direction: ltr\.\s*Target language/i)
  })

  it('opens with an explicit native accent and language lock', () => {
    const body = sectionBody(prompt, 'Accent and language lock')
    expect(body).toContain(
      'Speak exclusively in English (US) (en-US) with an authentic General American English accent.',
    )
    expect(body).toMatch(/native prosody, rhythm, stress, intonation, contractions, and connected speech/i)
    expect(body).toMatch(/never mix languages or code-switch/i)
    expect(body).toMatch(
      /Every spoken word, including the closing debrief block, stays in English \(US\)/i,
    )
  })

  it('starts with a natural greeting and the first recommendation question', () => {
    const body = sectionBody(prompt, 'Opening move')
    expect(body).toMatch(
      /Begin the session immediately with a natural greeting in English \(US\)/i,
    )
    expect(body).toMatch(/first question based on today's recommendation/i)
    expect(body).toMatch(/do not introduce yourself/i)
  })

  it('renders the recommendation in English from its structured fields', () => {
    const recommendation = englishRecommendation(memory)
    const withRecommendation = buildVoiceBridgePrompt(memory, recommendation)
    expect(promptHeaders(withRecommendation)).toEqual([
      'Accent and language lock',
      'Opening move',
      'Role',
      'Target language',
      'Learner profile',
      'Pedagogy',
      'Active error priorities',
      "Today's recommendation",
      'Conversational pacing',
      'Oral correction policy',
      'Pronunciation and prosody focus',
      'Portability',
      'Session close and debrief block',
    ])
    expect(withRecommendation).toContain(
      'Practice the recurring grammar pattern "I have went" until "I went" feels automatic.',
    )
    expect(withRecommendation).toContain(
      'Anchor: recurring grammar error "I have went" → "I went".',
    )
    expect(withRecommendation).not.toContain(recommendation.promptInstruction)
  })

  it('closes with exactly one English debrief block', () => {
    const start = prompt.indexOf('DEBRIEF_START')
    const end = prompt.indexOf('DEBRIEF_END')
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    expect(prompt.match(/DEBRIEF_START/g)).toHaveLength(1)
    expect(prompt.match(/DEBRIEF_END/g)).toHaveLength(1)

    const block = prompt.slice(start, end)
    expect(block).toContain('"new_errors"')
    expect(block).toContain('"suggested_collocations"')
    expect(block).not.toContain('Español')

    const closing = sectionBody(prompt, 'Session close and debrief block')
    expect(closing).toMatch(/exactly one summary block in English \(US\)/i)
    expect(closing).toMatch(/same language, accent, and voice/i)
    expect(closing).not.toContain('Español')
  })

  it('is deterministic and does not mutate the frozen record', () => {
    const snapshot = structuredClone(memory)
    expect(buildVoiceBridgePrompt(memory)).toBe(buildVoiceBridgePrompt(memory))
    buildVoiceBridgePrompt(memory)
    expect(memory).toEqual(snapshot)
  })
})

describe('voice bridge prompt — supported target packs', () => {
  it.each([
    ['de-DE', 'Deutsch', 'Hochdeutsch', 'Akzent und Sprachbindung'],
    ['fr-FR', 'Français', 'français métropolitain', 'Accent et verrouillage linguistique'],
    ['zh-CN', '中文', '标准普通话', '口音与语言锁定'],
  ] as const)(
    'writes the whole prompt in the %s target language',
    (code, label, accent, firstHeader) => {
      const prompt = buildVoiceBridgePrompt(
        makeMemory({
          language_config: { target_language: { code, label, direction: 'ltr' } },
        }),
      )
      expect(promptHeaders(prompt)[0]).toBe(firstHeader)
      expect(prompt).toContain(accent)
      expect(prompt).toContain('DEBRIEF_START')
      expect(prompt).toContain('DEBRIEF_END')
      expect(prompt).not.toContain('Español')
      expect(prompt).not.toContain('Conversational pacing')
      expect(prompt).not.toContain('Accent and language lock')
      expect(prompt).not.toContain('native language')
    },
  )

  it('keeps the native-language name out even when it differs from Spanish', () => {
    const prompt = buildVoiceBridgePrompt(
      makeMemory({
        language_config: {
          native_language: { code: 'fr-FR', label: 'Français', direction: 'ltr' },
          target_language: { code: 'de-DE', label: 'Deutsch', direction: 'ltr' },
        },
      }),
    )
    expect(prompt).not.toContain('Français')
    expect(prompt).toContain('Hochdeutsch')
    expect(prompt).toContain('DEBRIEF_START')
  })

  it('falls back to English directives for an unsupported base without native leakage', () => {
    const prompt = buildVoiceBridgePrompt(
      makeMemory({
        language_config: {
          target_language: { code: 'ar-SA', label: 'العربية', direction: 'rtl' },
        },
      }),
    )
    expect(prompt).toContain('## Accent and language lock')
    expect(prompt).toContain('العربية')
    expect(prompt).toContain('DEBRIEF_START')
    expect(prompt).not.toContain('Español')
  })
})

describe('voice bridge prompt — localized empty states and RTL', () => {
  it('states an empty ledger in the target language', () => {
    const prompt = buildVoiceBridgePrompt(englishMemory({ error_ledger: [] }))
    expect(sectionBody(prompt, 'Active error priorities')).toContain(
      'No active errors are recorded.',
    )
  })

  it('states empty focus areas and an empty domain in the target language', () => {
    const prompt = buildVoiceBridgePrompt(
      englishMemory({
        learner_profile: { focus_areas: [] },
        pedagogy_config: { domain_context: '' },
      }),
    )
    expect(sectionBody(prompt, 'Learner profile')).toContain('Focus areas: none configured.')
    expect(sectionBody(prompt, 'Pedagogy')).toContain(
      'No domain context is configured; keep the conversation general.',
    )
  })

  it('adds the right-to-left instruction for an rtl target', () => {
    const prompt = buildVoiceBridgePrompt(
      englishMemory({
        language_config: {
          target_language: { code: 'en-US', label: 'English (US)', direction: 'rtl' },
        },
      }),
    )
    expect(sectionBody(prompt, 'Pronunciation and prosody focus')).toMatch(
      /right-to-left reading and script direction/i,
    )
  })
})

describe('voice bridge prompt — pacing, correction, prosody and portability', () => {
  const prompt = buildVoiceBridgePrompt(englishMemory())

  it('requires pacing rules for short spoken turns', () => {
    const body = sectionBody(prompt, 'Conversational pacing')
    expect(body).toMatch(/turns short/i)
    expect(body).toMatch(/natural pauses/i)
    expect(body).toMatch(/no monologues/i)
    expect(body).toMatch(/at most one question at a time/i)
    expect(body).toMatch(/interrupt/i)
  })

  it('requires non-intrusive oral correction rules', () => {
    const body = sectionBody(prompt, 'Oral correction policy')
    expect(body).toMatch(/never interrupt/i)
    expect(body).toMatch(/recast/i)
    expect(body).toMatch(/correct form naturally/i)
    expect(body).toMatch(/at most one item per learner turn/i)
    expect(body).toMatch(/active error patterns/i)
    expect(body).toMatch(/continue the conversation/i)
  })

  it('never asks for written corrections during the conversation', () => {
    expect(prompt.toLowerCase()).not.toContain('written correction policy')
    expect(sectionBody(prompt, 'Portability')).toMatch(/written corrections or explanations/i)
  })

  it('names the target language and the full prosody checklist', () => {
    const body = sectionBody(prompt, 'Pronunciation and prosody focus')
    expect(body).toContain('en-US')
    expect(body).toContain('English (US)')
    expect(body).toContain('direction: left to right')
    expect(body).toMatch(/segmental accuracy/i)
    expect(body).toMatch(/stress/i)
    expect(body).toMatch(/rhythm/i)
    expect(body).toMatch(/intonation/i)
    expect(body).toMatch(/connected speech/i)
  })

  it('prioritises segmental accuracy and recasts for pronunciation', () => {
    const body = sectionBody(
      buildVoiceBridgePrompt(englishMemory({ learner_profile: { focus_areas: ['pronunciation'] } })),
      'Pronunciation and prosody focus',
    )
    expect(body).toMatch(/segmental accuracy and corrective recasts/i)
  })

  it('prioritises rhythm and flow for fluency', () => {
    const body = sectionBody(
      buildVoiceBridgePrompt(englishMemory({ learner_profile: { focus_areas: ['fluency'] } })),
      'Pronunciation and prosody focus',
    )
    expect(body).toMatch(/rhythm and flow/i)
    expect(body).toMatch(/over isolated accuracy/i)
  })

  it('still requires natural stress, rhythm and intonation without those focus areas', () => {
    const body = sectionBody(
      buildVoiceBridgePrompt(englishMemory({ learner_profile: { focus_areas: ['grammar'] } })),
      'Pronunciation and prosody focus',
    )
    expect(body).toMatch(/natural stress, rhythm, and intonation/i)
  })

  it('states portability without leaked product or storage references', () => {
    const body = sectionBody(prompt, 'Portability')
    expect(body).toMatch(/standalone plain text/i)
    expect(body).toMatch(/without modification/i)
    expect(body).toMatch(/product screens/i)
    expect(body).toMatch(/vendor-specific syntax/i)
    expect(body.toLowerCase()).not.toContain('json')
    expect(body.toLowerCase()).not.toContain('compai')
    expect(body.toLowerCase()).not.toContain('drive')
    expect(body.toLowerCase()).not.toContain('localstorage')
  })
})

describe('voice bridge prompt — determinism and portability guarantees', () => {
  const VENDORS = [
    'openai',
    'anthropic',
    'gemini',
    'mistral',
    'cohere',
    'groq',
    'ollama',
    'deepseek',
  ]

  it('produces byte-identical output on repeated calls', () => {
    const memory = englishMemory()
    expect(buildVoiceBridgePrompt(memory)).toBe(buildVoiceBridgePrompt(memory))
  })

  it('contains no vendor, product or storage reference', () => {
    const prompt = buildVoiceBridgePrompt(englishMemory())
    const lower = prompt.toLowerCase()
    expect(lower).not.toContain('compai')
    expect(lower).not.toContain('drive')
    expect(lower).not.toContain('localstorage')
    for (const vendor of VENDORS) {
      expect(lower).not.toContain(vendor)
    }
  })

  it('contains no unresolved placeholder', () => {
    const prompt = buildVoiceBridgePrompt(englishMemory())
    for (const marker of ['{{', '}}', '[TODO]', 'TBD', 'FIXME', '{label}', '{code}', '{accent}']) {
      expect(prompt).not.toContain(marker)
    }
  })

  it('does not mutate the frozen record', () => {
    const memory = englishMemory()
    const snapshot = structuredClone(memory)
    buildVoiceBridgePrompt(memory)
    expect(memory).toEqual(snapshot)
  })

  it('snapshots the rtl voice prompt', () => {
    const memory = makeMemory({
      language_config: {
        target_language: { code: 'ar-SA', label: 'العربية', direction: 'rtl' },
      },
    })
    expect(buildVoiceBridgePrompt(memory)).toMatchSnapshot()
  })
})

describe('voice bridge prompt — today recommendation', () => {
  it('keeps the shipped bytes when no recommendation is supplied', () => {
    const memory = englishMemory()
    expect(buildVoiceBridgePrompt(memory)).toBe(buildVoiceBridgePrompt(memory, null))
    expect(buildVoiceBridgePrompt(memory)).toBe(buildVoiceBridgePrompt(memory, undefined))
    expect(buildVoiceBridgePrompt(memory)).not.toContain("## Today's recommendation")
  })

  it('injects exactly one recommendation section with its instruction and anchor', () => {
    const memory = englishMemory({
      error_ledger: [ledgerEntry({ id: 'focus', occurrences: 4 })],
    })
    const recommendation = englishRecommendation(memory)
    const prompt = buildVoiceBridgePrompt(memory, recommendation)

    expect(promptHeaders(prompt)).toContain("Today's recommendation")
    expect(prompt).toContain(recommendation.pattern ?? '')
    expect(prompt).toContain(
      `Anchor: recurring ${recommendation.category} error "${recommendation.pattern}" → "${recommendation.correction}".`,
    )
    expect(prompt.match(/## Today's recommendation/g)).toHaveLength(1)
  })

  it('renders continuity, domain, and fresh-start anchors', () => {
    const continuityMemory = englishMemory({
      error_ledger: [],
      sessions: [
        {
          id: 'ses',
          date: '2026-12-10',
          turns: [{ id: 'turn', role: 'learner', content: 'A recent topic.' }],
        },
      ],
    })
    const domainMemory = englishMemory({
      error_ledger: [],
      sessions: [],
      pedagogy_config: { domain_context: 'software engineering' },
    })
    const freshMemory = englishMemory({
      error_ledger: [],
      sessions: [],
      pedagogy_config: { domain_context: '' },
    })

    const continuity = buildDailyRecommendations(continuityMemory)[0]
    const domain = buildDailyRecommendations(domainMemory)[0]
    const fresh = buildDailyRecommendations(freshMemory)[0]
    if (continuity === undefined || domain === undefined || fresh === undefined) {
      throw new Error('missing recommendations')
    }

    expect(buildVoiceBridgePrompt(continuityMemory, continuity)).toContain(
      'Anchor: recent topic "A recent topic.".',
    )
    expect(buildVoiceBridgePrompt(domainMemory, domain)).toContain(
      'Anchor: configured domain "software engineering".',
    )
    expect(buildVoiceBridgePrompt(freshMemory, fresh)).toContain('Anchor: open topic.')
  })
})
