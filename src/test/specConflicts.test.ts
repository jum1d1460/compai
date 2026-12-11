import { describe, expect, it } from 'vitest'
import { createDefaultMemory } from '../config/defaultMemory'
import { loadMemory, normalizeMemory } from '../services/memoryValidator'
import type { CompAIMemory, LoadContext } from '../types/memory'

const ctx: LoadContext = {
  activeTargetLanguage: 'de-DE',
  fileName: 'compai_memory_de-DE.json',
  uiLocale: 'es',
  nativeLanguage: { code: 'es', label: 'Español', direction: 'ltr' },
  label: 'Deutsch',
  direction: 'ltr',
  today: '2026-12-10',
}

const record = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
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

describe('spec conflict pins', () => {
  it('C1 (US2.5/SC-005): idempotence is functional, not identity', () => {
    const withExtraKey = record({ legacy_extra: 'dropped' })
    const first = normalizeMemory(withExtraKey, ctx)
    const second = normalizeMemory(first.memory as unknown as Record<string, unknown>, ctx)
    expect(second.memory).toEqual(first.memory)
    expect(first.memory).not.toHaveProperty('legacy_extra')
  })

  it('C2 (FR-020/FR-024): a future version is only unsupported_future_version', () => {
    const result = loadMemory(JSON.stringify(record({ schema_version: 99 })), ctx)
    expect(result.diagnostics).toEqual([
      { code: 'unsupported_future_version', field_path: 'schema_version' },
    ])
  })

  it('C3 (US1.4/FR-011): an invalid active code yields und/Undetermined and one diagnostic', () => {
    const result = loadMemory(JSON.stringify(record()), { ...ctx, activeTargetLanguage: '' })
    expect(result.memory.language_config.target_language).toEqual({
      code: 'und',
      label: 'Undetermined',
      direction: 'ltr',
    })
    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0]?.code).toBe('invalid_target_language_code')
  })

  it('C6 (FR-011): a non-preset code keeps the generic ltr direction', () => {
    const { memory } = createDefaultMemory('ar-SA')
    expect(memory.language_config.target_language.direction).toBe('ltr')
  })

  it('keeps the seven-field shape after a load', () => {
    const result = loadMemory(JSON.stringify(record()), ctx)
    expect(Object.keys(result.memory as CompAIMemory)).toHaveLength(7)
  })
})
