import { describe, expect, expectTypeOf, it } from 'vitest'
import { createDefaultMemory } from '../config/defaultMemory'
import { validateBackup } from '../services/memoryBackup'
import { normalizeMemory } from '../services/memoryValidator'
import { serializeMemoryForDrive } from '../services/googleDrive'
import type {
  LoadContext,
  SessionTurn,
  StudySession,
} from '../types/memory'

const CONTEXT: LoadContext = {
  activeTargetLanguage: 'de-DE',
  fileName: 'compai_memory_de-DE.json',
  uiLocale: 'en',
  nativeLanguage: { code: 'es', label: 'Español', direction: 'ltr' },
  label: 'Deutsch',
  direction: 'ltr',
  today: '2026-12-11',
}

const CORRECTION = {
  original: 'ich habe gegangen',
  corrected: 'ich bin gegangen',
  tier: 'grammar',
  explanation: 'Verbos de movimiento usan sein.',
  explanation_locale: 'es',
} as const

const VALID_SESSION: StudySession = {
  id: 'ses_alpha',
  date: '2026-12-10',
  turns: [
    { id: 'turn_1', role: 'learner', content: 'Hallo, ich habe gegangen.' },
    {
      id: 'turn_1_reply',
      role: 'compa',
      content: 'Fast! Probemos otra vez.',
      corrections: [CORRECTION],
    },
  ],
}

function legacyRecord(): Record<string, unknown> {
  return {
    schema_version: 1,
    language_config: {
      ui_locale: 'en',
      native_language: { code: 'es', label: 'Español', direction: 'ltr' },
      target_language: { code: 'de-DE', label: 'Deutsch', direction: 'ltr' },
    },
    pedagogy_config: { register: 'formal', domain_context: 'software', strictness: 'strict' },
    learner_profile: {
      current_level: 'A2',
      target_level: 'B1',
      focus_areas: ['grammar', 'writing'],
    },
    error_ledger: [
      {
        id: 'err_1',
        category: 'grammar',
        pattern: 'ich habe gegangen',
        correction: 'ich bin gegangen',
        occurrences: 2,
        status: 'active',
        last_seen: '2026-12-09',
      },
    ],
    collocations: [
      { id: 'col_1', expression: 'ins Kino gehen', meaning: 'ir al cine', status: 'learning' },
    ],
  }
}

function postHistoryRecord(sessions: readonly StudySession[] = [VALID_SESSION]): Record<string, unknown> {
  return { ...legacyRecord(), sessions }
}

describe('session history types', () => {
  it('accepts the spec shapes', () => {
    expectTypeOf<StudySession>().toMatchTypeOf<{
      id: string
      date: string
      turns: readonly SessionTurn[]
    }>()
    expectTypeOf<SessionTurn['role']>().toEqualTypeOf<'learner' | 'compa'>()
  })
})

describe('legacy normalization', () => {
  it('adds an empty history, preserves every existing field, and reports one repair', () => {
    const legacy = legacyRecord()
    const loaded = normalizeMemory(legacy, CONTEXT)

    expect(loaded.memory.sessions).toEqual([])
    expect(loaded.memory.schema_version).toBe(legacy.schema_version)
    expect(loaded.memory.language_config).toEqual(legacy.language_config)
    expect(loaded.memory.pedagogy_config).toEqual(legacy.pedagogy_config)
    expect(loaded.memory.learner_profile).toEqual(legacy.learner_profile)
    expect(loaded.memory.error_ledger).toEqual(legacy.error_ledger)
    expect(loaded.memory.collocations).toEqual(legacy.collocations)

    const history = loaded.diagnostics.filter((diagnostic) => diagnostic.field_path === 'sessions')
    expect(history).toEqual([{ code: 'repaired_field', field_path: 'sessions' }])
  })

  it('does not require sessions in a backup and repairs it', () => {
    const result = validateBackup(JSON.stringify(legacyRecord()), {
      langCode: 'de-DE',
      uiLocale: 'en',
      nativeLanguage: { code: 'es', label: 'Español', direction: 'ltr' },
      today: '2026-12-11',
    })

    expect(result.outcome).toBe('repaired')
    expect(result.memory?.sessions).toEqual([])
    expect(result.diagnostics).toContainEqual({ code: 'repaired_field', field_path: 'sessions' })
  })
})

describe('valid history', () => {
  it('preserves sessions, turns, and corrections in order with no history diagnostic', () => {
    const loaded = normalizeMemory(postHistoryRecord(), CONTEXT)

    expect(loaded.memory.sessions).toEqual([VALID_SESSION])
    expect(loaded.diagnostics).toEqual([])
  })

  it('restores a post-007 backup unchanged', () => {
    const result = validateBackup(JSON.stringify(postHistoryRecord()), {
      langCode: 'de-DE',
      uiLocale: 'en',
      nativeLanguage: { code: 'es', label: 'Español', direction: 'ltr' },
      today: '2026-12-11',
    })

    expect(result.outcome).toBe('valid')
    expect(result.memory?.sessions).toEqual([VALID_SESSION])
  })

  it('round-trips through the Drive serializer with no diagnostics', () => {
    const loaded = normalizeMemory(postHistoryRecord(), CONTEXT)
    const serialized = serializeMemoryForDrive(loaded.memory)
    expect(serialized).toContain('"sessions"')
    const reparsed = normalizeMemory(JSON.parse(serialized), CONTEXT)

    expect(reparsed.memory).toEqual(loaded.memory)
    expect(reparsed.diagnostics).toEqual([])
  })
})

describe('malformed history', () => {
  it('drops only a malformed session and counts once', () => {
    const loaded = normalizeMemory(
      postHistoryRecord([VALID_SESSION, null as unknown as StudySession, {
        id: '',
        date: '2026-12-09',
        turns: [],
      }]),
      CONTEXT,
    )

    expect(loaded.memory.sessions).toEqual([VALID_SESSION])
    expect(loaded.diagnostics).toContainEqual({ code: 'dropped_entries', field_path: 'sessions' })
  })

  it('drops an impossible date', () => {
    const loaded = normalizeMemory(
      postHistoryRecord([
        VALID_SESSION,
        { id: 'ses_bad', date: '2026-02-30', turns: [] },
      ]),
      CONTEXT,
    )

    expect(loaded.memory.sessions.map((session) => session.id)).toEqual(['ses_alpha'])
    expect(loaded.diagnostics).toContainEqual({ code: 'dropped_entries', field_path: 'sessions' })
  })

  it('keeps the first occurrence of a duplicate session id', () => {
    const duplicate: StudySession = { ...VALID_SESSION, date: '2026-12-08' }
    const loaded = normalizeMemory(
      postHistoryRecord([VALID_SESSION, duplicate]),
      CONTEXT,
    )

    expect(loaded.memory.sessions).toEqual([VALID_SESSION])
  })

  it('keeps only one session per date', () => {
    const duplicateDate: StudySession = { ...VALID_SESSION, id: 'ses_other' }
    const loaded = normalizeMemory(
      postHistoryRecord([VALID_SESSION, duplicateDate]),
      CONTEXT,
    )

    expect(loaded.memory.sessions.map((session) => session.id)).toEqual(['ses_alpha'])
  })

  it('drops only a malformed turn and keeps its siblings', () => {
    const session: StudySession = {
      ...VALID_SESSION,
      turns: [
        { id: 'turn_1', role: 'learner', content: 'Hallo' },
        null as unknown as SessionTurn,
        { id: '', role: 'learner', content: 'Hallo' },
        { id: 'turn_bad', role: 'teacher' as 'learner', content: 'Hallo' },
        { id: 'turn_2', role: 'learner', content: 'Guten Tag' },
      ],
    }
    const loaded = normalizeMemory(postHistoryRecord([session]), CONTEXT)

    expect(loaded.memory.sessions[0]?.turns.map((turn) => turn.id)).toEqual(['turn_1', 'turn_2'])
    expect(loaded.diagnostics).toContainEqual({ code: 'dropped_entries', field_path: 'sessions' })
  })

  it('drops only a malformed correction and keeps the turn and its siblings', () => {
    const session: StudySession = {
      ...VALID_SESSION,
      turns: [
        VALID_SESSION.turns[0] as SessionTurn,
        {
          id: 'turn_1_reply',
          role: 'compa',
          content: 'Fast!',
          corrections: [
            CORRECTION,
            null as unknown as typeof CORRECTION,
            { original: 'x', corrected: 'y', tier: 'lexis' as 'grammar', explanation: 'z' },
            {
              original: 'der Hund',
              corrected: 'den Hund',
              tier: 'grammar',
              explanation: 'Acusativo.',
            },
          ],
        },
      ],
    }
    const loaded = normalizeMemory(postHistoryRecord([session]), CONTEXT)

    expect(loaded.memory.sessions[0]?.turns[1]?.corrections).toEqual([
      CORRECTION,
      {
        original: 'der Hund',
        corrected: 'den Hund',
        tier: 'grammar',
        explanation: 'Acusativo.',
      },
    ])
    expect(loaded.diagnostics).toContainEqual({ code: 'dropped_entries', field_path: 'sessions' })
  })

  it('does not persist corrections on learner turns', () => {
    const session: StudySession = {
      ...VALID_SESSION,
      turns: [
        {
          id: 'turn_1',
          role: 'learner',
          content: 'Hallo',
          corrections: [CORRECTION],
        },
      ],
    }
    const loaded = normalizeMemory(postHistoryRecord([session]), CONTEXT)

    expect(loaded.memory.sessions[0]?.turns[0]?.corrections).toBeUndefined()
  })

  it('drops a non-array sessions field and counts once', () => {
    const record = { ...legacyRecord(), sessions: 'nope' }
    const loaded = normalizeMemory(record, CONTEXT)

    expect(loaded.memory.sessions).toEqual([])
    expect(loaded.diagnostics).toContainEqual({ code: 'dropped_entries', field_path: 'sessions' })
  })
})

describe('factory records', () => {
  it('start with an empty history', () => {
    const { memory } = createDefaultMemory('de-DE')
    expect(memory.sessions).toEqual([])
    expect(Object.isFrozen(memory.sessions)).toBe(true)
  })
})
