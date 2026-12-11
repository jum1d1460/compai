import { describe, expect, it } from 'vitest'
import { loadMemory, normalizeMemory, parseMemoryJson } from '../services/memoryValidator'
import type { LoadContext } from '../types/memory'

const ctx: LoadContext = {
  activeTargetLanguage: 'de-DE',
  fileName: 'compai_memory_de-DE.json',
  uiLocale: 'es',
  nativeLanguage: { code: 'es', label: 'Español', direction: 'ltr' },
  label: 'Deutsch',
  direction: 'ltr',
  today: '2026-12-10',
}

const validRecord = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  schema_version: 1,
  language_config: {
    ui_locale: 'es',
    native_language: { code: 'es', label: 'Español', direction: 'ltr' },
    target_language: { code: 'de-DE', label: 'Deutsch', direction: 'ltr' },
  },
  pedagogy_config: { register: 'formal', domain_context: '', strictness: 'strict' },
  learner_profile: { current_level: 'A2', target_level: 'B1', focus_areas: ['grammar'] },
  error_ledger: [],
  collocations: [],
  sessions: [],
  ...overrides,
})

describe('parseMemoryJson', () => {
  it('reports an empty file for null and whitespace', () => {
    expect(parseMemoryJson(null)).toEqual({ value: null, diagnostics: [{ code: 'empty_file' }] })
    expect(parseMemoryJson('   ').diagnostics).toEqual([{ code: 'empty_file' }])
  })

  it('strips a UTF-8 BOM before parsing', () => {
    const result = parseMemoryJson('\uFEFF{"schema_version":1}')
    expect(result.diagnostics).toEqual([])
    expect(result.value).toEqual({ schema_version: 1 })
  })

  it('reports invalid JSON instead of throwing', () => {
    expect(parseMemoryJson('{"a":').diagnostics).toEqual([{ code: 'invalid_json' }])
    expect(parseMemoryJson('{a:1}').diagnostics).toEqual([{ code: 'invalid_json' }])
  })

  it.each(['[]', '"text"', 'null', '42', 'true'])('reports invalid shape for %s', (raw) => {
    expect(parseMemoryJson(raw).diagnostics).toEqual([{ code: 'invalid_shape' }])
  })
})

describe('normalizeMemory — schema version', () => {
  it.each(['1', 1.5, true, -1])('rejects a non-integer version %s', (version) => {
    const result = normalizeMemory(validRecord({ schema_version: version }), ctx)
    expect(result.origin).toBe('factory')
    expect(result.diagnostics).toEqual([{ code: 'invalid_version', field_path: 'schema_version' }])
  })

  it('rejects a future version and returns the factory record', () => {
    const result = normalizeMemory(validRecord({ schema_version: 2 }), ctx)
    expect(result.origin).toBe('factory')
    expect(result.diagnostics).toEqual([
      { code: 'unsupported_future_version', field_path: 'schema_version' },
    ])
    expect(result.memory.language_config.target_language.code).toBe('de-DE')
  })

  it.each([undefined, null, 0])('normalizes a legacy version %s to 1', (version) => {
    const record = validRecord()
    if (version === undefined) {
      delete record.schema_version
    } else {
      record.schema_version = version
    }
    const result = normalizeMemory(record, ctx)
    expect(result.origin).toBe('stored')
    expect(result.memory.schema_version).toBe(1)
    expect(result.diagnostics).toEqual([{ code: 'repaired_field', field_path: 'schema_version' }])
  })

  it('is idempotent for a current record', () => {
    const first = normalizeMemory(validRecord(), ctx)
    const second = normalizeMemory(validRecord(), ctx)
    expect(first.diagnostics).toEqual([])
    expect(second).toEqual(first)
    expect(first.memory).toEqual(validRecord())
  })
})

describe('normalizeMemory — language and field repair', () => {
  it('rejects a record for another target language', () => {
    const record = validRecord({
      language_config: {
        ui_locale: 'es',
        native_language: { code: 'es', label: 'Español', direction: 'ltr' },
        target_language: { code: 'fr-FR', label: 'Français', direction: 'ltr' },
      },
    })
    const result = normalizeMemory(record, ctx)
    expect(result.origin).toBe('factory')
    expect(result.diagnostics).toEqual([
      { code: 'language_mismatch', field_path: 'language_config.target_language.code' },
    ])
    expect(result.memory.language_config.target_language.code).toBe('de-DE')
  })

  it('repairs only the invalid field', () => {
    const record = validRecord({
      pedagogy_config: { register: 'formal', domain_context: 'engineering', strictness: 'extreme' },
    })
    const result = normalizeMemory(record, ctx)
    expect(result.origin).toBe('stored')
    expect(result.memory.pedagogy_config).toEqual({
      register: 'formal',
      domain_context: 'engineering',
      strictness: 'strict',
    })
    expect(result.diagnostics).toEqual([
      { code: 'repaired_field', field_path: 'pedagogy_config.strictness' },
    ])
  })

  it('accepts an empty domain context', () => {
    const result = normalizeMemory(validRecord(), ctx)
    expect(result.memory.pedagogy_config.domain_context).toBe('')
    expect(result.diagnostics).toEqual([])
  })

  it('drops unknown focus areas and keeps the rest in order', () => {
    const record = validRecord({
      learner_profile: { current_level: 'A2', target_level: 'B1', focus_areas: ['grammar', 'astrology', 'writing'] },
    })
    const result = normalizeMemory(record, ctx)
    expect(result.memory.learner_profile.focus_areas).toEqual(['grammar', 'writing'])
    expect(result.diagnostics).toEqual([
      { code: 'repaired_field', field_path: 'learner_profile.focus_areas' },
    ])
  })

  it('replaces an invalid direction and keeps the language code', () => {
    const record = validRecord({
      language_config: {
        ui_locale: 'es',
        native_language: { code: 'es', label: 'Español', direction: 'sideways' },
        target_language: { code: 'de-DE', label: 'Deutsch', direction: 'sideways' },
      },
    })
    const result = normalizeMemory(record, ctx)
    expect(result.memory.language_config.native_language).toEqual({
      code: 'es',
      label: 'Español',
      direction: 'ltr',
    })
    expect(result.memory.language_config.target_language.direction).toBe('ltr')
    expect(result.diagnostics).toEqual([
      { code: 'repaired_field', field_path: 'language_config.native_language.direction' },
      { code: 'repaired_field', field_path: 'language_config.target_language.direction' },
    ])
  })

  it('rebuilds a missing language configuration from the active target', () => {
    const record = validRecord()
    delete record.language_config
    const result = normalizeMemory(record, ctx)
    expect(result.origin).toBe('stored')
    expect(result.memory.language_config.target_language.code).toBe('de-DE')
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'repaired_field',
      'repaired_field',
      'repaired_field',
    ])
  })

  it('replaces an unsupported ui_locale and reports the fallback', () => {
    const record = validRecord({
      language_config: {
        ui_locale: 'xx',
        native_language: { code: 'es', label: 'Español', direction: 'ltr' },
        target_language: { code: 'de-DE', label: 'Deutsch', direction: 'ltr' },
      },
    })
    const result = normalizeMemory(record, ctx)
    expect(result.memory.language_config.ui_locale).toBe('es')
    expect(result.diagnostics).toEqual([
      { code: 'repaired_field', field_path: 'language_config.ui_locale' },
      { code: 'ui_locale_fallback' },
    ])
  })
})

describe('normalizeMemory — entry triage', () => {
  const entry = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
    id: 'e1',
    category: 'grammar',
    pattern: 'der Hund',
    correction: 'den Hund',
    occurrences: 2,
    status: 'active',
    last_seen: '2026-12-01',
    ...overrides,
  })

  it('keeps valid entries untouched', () => {
    const result = normalizeMemory(validRecord({ error_ledger: [entry()] }), ctx)
    expect(result.memory.error_ledger).toHaveLength(1)
    expect(result.diagnostics).toEqual([])
  })

  it.each([
    ['missing pattern', { pattern: undefined }],
    ['empty correction', { correction: '' }],
    ['unknown category', { category: 'syntax' }],
    ['zero occurrences', { occurrences: 0 }],
    ['negative occurrences', { occurrences: -3 }],
    ['fractional occurrences', { occurrences: 1.5 }],
    ['unknown status', { status: 'paused' }],
  ])('drops an entry with %s', (_label, overrides) => {
    const bad = entry(overrides)
    if ('pattern' in overrides) delete bad.pattern
    const result = normalizeMemory(validRecord({ error_ledger: [bad, entry({ id: 'good' })] }), ctx)
    expect(result.memory.error_ledger).toHaveLength(1)
    expect(result.memory.error_ledger[0]?.id).toBe('good')
    expect(result.diagnostics).toContainEqual({ code: 'dropped_entries', field_path: 'error_ledger' })
  })

  it('keeps the first occurrence of a duplicate ledger id', () => {
    const result = normalizeMemory(
      validRecord({ error_ledger: [entry({ id: 'same', pattern: 'first' }), entry({ id: 'same', pattern: 'second' })] }),
      ctx,
    )
    expect(result.memory.error_ledger).toHaveLength(1)
    expect(result.memory.error_ledger[0]?.pattern).toBe('first')
    expect(result.diagnostics).toEqual([{ code: 'dropped_entries', field_path: 'error_ledger' }])
  })

  it('drops a collocation missing its meaning and keeps the rest', () => {
    const result = normalizeMemory(
      validRecord({
        collocations: [
          { id: 'c1', expression: 'die Tür', meaning: 'the door', status: 'learning' },
          { id: 'c2', expression: 'der Tisch', status: 'mastered' },
        ],
      }),
      ctx,
    )
    expect(result.memory.collocations).toHaveLength(1)
    expect(result.memory.collocations[0]?.id).toBe('c1')
    expect(result.diagnostics).toEqual([{ code: 'dropped_entries', field_path: 'collocations' }])
  })

  it('replaces a non-array ledger with an empty array', () => {
    const result = normalizeMemory(validRecord({ error_ledger: 'nope' }), ctx)
    expect(result.memory.error_ledger).toEqual([])
    expect(result.diagnostics).toEqual([{ code: 'dropped_entries', field_path: 'error_ledger' }])
  })
})

describe('normalizeMemory — diagnostic ordering', () => {
  it('emits diagnostics in stage order and warns on a same-language pair', () => {
    const record = validRecord({
      language_config: {
        ui_locale: 'es',
        native_language: { code: 'de-DE', label: 'Deutsch', direction: 'ltr' },
        target_language: { code: 'de-DE', label: 'Deutsch', direction: 'ltr' },
      },
      pedagogy_config: { register: 'formal', domain_context: '', strictness: 'extreme' },
      learner_profile: { current_level: 'A2', target_level: 'B1', focus_areas: ['nope'] },
    })
    delete record.schema_version

    const result = normalizeMemory(record, ctx)
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'repaired_field',
      'repaired_field',
      'repaired_field',
      'same_language_pair',
    ])
    expect(result.diagnostics.map((diagnostic) => diagnostic.field_path)).toEqual([
      'schema_version',
      'pedagogy_config.strictness',
      'learner_profile.focus_areas',
      'language_config',
    ])
  })

  it('does not warn when native and target differ', () => {
    const result = normalizeMemory(validRecord(), ctx)
    expect(result.diagnostics).toEqual([])
  })
})

describe('loadMemory', () => {
  it('returns the factory record for an empty file', async () => {
    const result = loadMemory(null, ctx)
    expect(result.origin).toBe('factory')
    expect(result.diagnostics).toEqual([{ code: 'empty_file' }])
    expect(result.memory.pedagogy_config.strictness).toBe('strict')
  })

  it('returns the factory record for invalid JSON', async () => {
    const result = loadMemory('{"a":', ctx)
    expect(result.origin).toBe('factory')
    expect(result.diagnostics).toEqual([{ code: 'invalid_json' }])
  })

  it('returns a stored record for valid JSON', async () => {
    const result = loadMemory(JSON.stringify(validRecord()), ctx)
    expect(result.origin).toBe('stored')
    expect(result.diagnostics).toEqual([])
    expect(result.memory.language_config.target_language.code).toBe('de-DE')
  })

  it('returns an undetermined record for an empty active code', () => {
    const result = loadMemory(JSON.stringify(validRecord()), { ...ctx, activeTargetLanguage: '' })
    expect(result.origin).toBe('factory')
    expect(result.memory.language_config.target_language).toEqual({
      code: 'und',
      label: 'Undetermined',
      direction: 'ltr',
    })
    expect(result.diagnostics).toEqual([
      { code: 'invalid_target_language_code', field_path: 'target_language.code' },
    ])
  })
})

describe('normalizeMemory — determinism and non-mutation', () => {
  it('returns deeply equal results for equal inputs', () => {
    const record = validRecord()
    expect(normalizeMemory(record, ctx)).toEqual(normalizeMemory(record, ctx))
  })

  it('does not mutate a deeply frozen input', () => {
    const record = validRecord({
      error_ledger: [
        { id: 'e1', category: 'grammar', pattern: 'a', correction: 'b', occurrences: 1, status: 'active', last_seen: '2026-12-01' },
      ],
    })
    const frozen = Object.freeze(record)
    expect(() => normalizeMemory(frozen, ctx)).not.toThrow()
    expect(record.schema_version).toBe(1)
  })

  it('returns new references, not the input collections', () => {
    const ledger = [
      { id: 'e1', category: 'grammar' as const, pattern: 'a', correction: 'b', occurrences: 1, status: 'active' as const, last_seen: '2026-12-01' },
    ]
    const record = validRecord({ error_ledger: ledger })
    const result = normalizeMemory(record, ctx)
    expect(result.memory.error_ledger).not.toBe(ledger)
    expect(result.memory.error_ledger[0]).not.toBe(ledger[0])
  })
})

describe('normalizeMemory — learner edits survive a reload', () => {
  it('keeps a non-default domain context untouched', () => {
    const record = validRecord({
      pedagogy_config: { register: 'formal', domain_context: 'software engineering', strictness: 'strict' },
    })
    const result = loadMemory(JSON.stringify(record), ctx)
    expect(result.origin).toBe('stored')
    expect(result.memory.pedagogy_config.domain_context).toBe('software engineering')
    expect(result.diagnostics).toEqual([])
  })

  it('treats an empty domain context as a valid "no domain" value', () => {
    const record = validRecord({
      pedagogy_config: { register: 'formal', domain_context: '', strictness: 'strict' },
    })
    const result = loadMemory(JSON.stringify(record), ctx)
    expect(result.memory.pedagogy_config.domain_context).toBe('')
    expect(result.diagnostics).toEqual([])
  })
})
