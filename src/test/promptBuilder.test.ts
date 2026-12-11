import { describe, expect, it } from 'vitest'
import {
  MAX_ACTIVE_ERRORS,
  MAX_RELEVANT_COLLOCATIONS,
  buildVoiceBridgePrompt,
  buildWrittenStudioPrompt,
  selectActiveErrors,
  selectLearningCollocations,
} from '../services/promptBuilder'
import type { CollocationEntry, ErrorLedgerEntry } from '../types/memory'
import { buildDailyRecommendations } from '../services/sessionRecommender'
import { makeMemory } from './fixtures/memoryFixture'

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

describe('voice bridge prompt — structure and shared core', () => {
  it('emits the nine headers in the declared order', () => {
    expect(promptHeaders(buildVoiceBridgePrompt(makeMemory()))).toEqual([
      'Role',
      'Language pair',
      'Learner profile',
      'Pedagogy',
      'Active error priorities',
      'Conversational pacing',
      'Oral correction policy',
      'Pronunciation and prosody focus',
      'Portability',
    ])
  })

  it('shares the five context sections byte-for-byte with the written prompt', () => {
    const memory = makeMemory()
    const written = buildWrittenStudioPrompt(memory)
    const voice = buildVoiceBridgePrompt(memory)
    for (const title of [
      'Role',
      'Language pair',
      'Learner profile',
      'Pedagogy',
      'Active error priorities',
    ]) {
      expect(sectionBody(voice, title), title).toBe(sectionBody(written, title))
    }
  })

  it('returns a plain string with no trailing newline', () => {
    const prompt = buildVoiceBridgePrompt(makeMemory())
    expect(typeof prompt).toBe('string')
    expect(prompt.endsWith('\n')).toBe(false)
  })
})

describe('voice bridge prompt — pacing and oral correction', () => {
  const voice = buildVoiceBridgePrompt(makeMemory())

  it('requires pacing rules for short spoken turns', () => {
    const body = sectionBody(voice, 'Conversational pacing')
    expect(body).toMatch(/short turns/i)
    expect(body).toMatch(/natural pauses/i)
    expect(body).toMatch(/no monologues/i)
    expect(body).toMatch(/at most one question at a time/i)
    expect(body).toMatch(/interrupt/i)
  })

  it('requires non-intrusive oral correction rules', () => {
    const body = sectionBody(voice, 'Oral correction policy')
    expect(body).toMatch(/never interrupt/i)
    expect(body).toMatch(/recast/i)
    expect(body).toMatch(/correct form naturally/i)
    expect(body).toMatch(/at most one item per learner turn/i)
    expect(body).toMatch(/prioriti[sz]e active ledger patterns/i)
    expect(body).toMatch(/continue the conversation/i)
  })

  it('never asks for written corrections', () => {
    expect(voice.toLowerCase()).not.toContain('written correction')
  })
})

describe('voice bridge prompt — pronunciation, prosody and portability', () => {
  const prosody = (focusAreas: readonly ('pronunciation' | 'fluency' | 'grammar')[], direction: 'ltr' | 'rtl' = 'ltr') =>
    sectionBody(
      buildVoiceBridgePrompt(
        makeMemory({
          language_config: {
            target_language: { code: 'fr-FR', label: 'Français', direction },
          },
          learner_profile: { focus_areas: focusAreas },
        }),
      ),
      'Pronunciation and prosody focus',
    )

  it('names the target language and the full prosody checklist', () => {
    const body = prosody([])
    expect(body).toContain('fr-FR')
    expect(body).toContain('Français')
    expect(body).toContain('direction: ltr')
    expect(body).toMatch(/segmental accuracy/i)
    expect(body).toMatch(/stress/i)
    expect(body).toMatch(/rhythm/i)
    expect(body).toMatch(/intonation/i)
    expect(body).toMatch(/connected speech/i)
  })

  it('prioritises segmental accuracy and recasts for pronunciation', () => {
    expect(prosody(['pronunciation'])).toMatch(/segmental accuracy and corrective recasts/i)
  })

  it('prioritises rhythm and flow for fluency', () => {
    const body = prosody(['fluency'])
    expect(body).toMatch(/rhythm and flow/i)
    expect(body).toMatch(/over isolated accuracy/i)
  })

  it('still requires natural stress, rhythm and intonation without those focus areas', () => {
    expect(prosody(['grammar'])).toMatch(/natural stress, rhythm, and intonation/i)
  })

  it('adds the right-to-left instruction for an rtl target', () => {
    expect(prosody([], 'rtl')).toMatch(/right-to-left reading and script direction/i)
  })

  it('does not throw for empty focus areas', () => {
    expect(() => prosody([])).not.toThrow()
  })

  it('states portability without leaked product or storage references', () => {
    const body = sectionBody(buildVoiceBridgePrompt(makeMemory()), 'Portability')
    expect(body).toMatch(/standalone plain text/i)
    expect(body).toMatch(/without modification/i)
    expect(body).toMatch(/structured output/i)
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
    const memory = makeMemory()
    expect(buildVoiceBridgePrompt(memory)).toBe(buildVoiceBridgePrompt(memory))
  })

  it('contains no JSON, vendor, product or storage reference', () => {
    const prompt = buildVoiceBridgePrompt(makeMemory())
    const lower = prompt.toLowerCase()
    expect(lower).not.toContain('json')
    expect(lower).not.toContain('compai')
    expect(lower).not.toContain('drive')
    expect(lower).not.toContain('localstorage')
    for (const vendor of VENDORS) {
      expect(lower).not.toContain(vendor)
    }
  })

  it('contains no unresolved placeholder', () => {
    const prompt = buildVoiceBridgePrompt(makeMemory())
    for (const marker of ['{{', '}}', '[TODO]', 'TBD', 'FIXME']) {
      expect(prompt).not.toContain(marker)
    }
  })

  it('keeps the five shared sections identical after all voice edits', () => {
    const memory = makeMemory({
      error_ledger: Array.from({ length: 6 }, (_, index) =>
        ledgerEntry({ id: `v-${index}`, occurrences: 6 - index }),
      ),
      collocations: [collocation({ expression: 'voice-only', meaning: 'solo voz' })],
    })
    const written = buildWrittenStudioPrompt(memory)
    const voice = buildVoiceBridgePrompt(memory)
    for (const title of [
      'Role',
      'Language pair',
      'Learner profile',
      'Pedagogy',
      'Active error priorities',
    ]) {
      expect(sectionBody(voice, title), title).toBe(sectionBody(written, title))
    }
  })

  it('does not mutate the frozen record', () => {
    const memory = makeMemory()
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
    const memory = makeMemory()
    expect(buildVoiceBridgePrompt(memory)).toBe(buildVoiceBridgePrompt(memory, null))
    expect(buildVoiceBridgePrompt(memory)).toBe(buildVoiceBridgePrompt(memory, undefined))
    expect(buildVoiceBridgePrompt(memory)).not.toContain("## Today's recommendation")
  })

  it('injects exactly one recommendation section with its instruction and anchor', () => {
    const memory = makeMemory({
      error_ledger: [ledgerEntry({ id: 'focus', occurrences: 4 })],
    })
    const [recommendation] = buildDailyRecommendations(memory)
    if (recommendation === undefined) throw new Error('missing recommendation')

    const prompt = buildVoiceBridgePrompt(memory, recommendation)

    expect(promptHeaders(prompt)).toEqual([
      'Role',
      'Language pair',
      'Learner profile',
      'Pedagogy',
      'Active error priorities',
      "Today's recommendation",
      'Conversational pacing',
      'Oral correction policy',
      'Pronunciation and prosody focus',
      'Portability',
    ])
    expect(prompt).toContain(recommendation.promptInstruction)
    expect(prompt).toContain(
      `Anchor: recurring ${recommendation.category} error "${recommendation.pattern}" → "${recommendation.correction}".`,
    )
    expect(prompt.match(/## Today's recommendation/g)).toHaveLength(1)
  })

  it('renders continuity, domain, and fresh-start anchors', () => {
    const continuityMemory = makeMemory({
      error_ledger: [],
      sessions: [
        {
          id: 'ses',
          date: '2026-12-10',
          turns: [{ id: 'turn', role: 'learner', content: 'Ein Thema.' }],
        },
      ],
    })
    const domainMemory = makeMemory({
      error_ledger: [],
      sessions: [],
      pedagogy_config: { domain_context: 'software engineering' },
    })
    const freshMemory = makeMemory({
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
      'Anchor: recent topic "Ein Thema.".',
    )
    expect(buildVoiceBridgePrompt(domainMemory, domain)).toContain(
      'Anchor: configured domain "software engineering".',
    )
    expect(buildVoiceBridgePrompt(freshMemory, fresh)).toContain('Anchor: open topic.')
  })
})
