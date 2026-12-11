import { describe, expect, expectTypeOf, it } from 'vitest'
import {
  ERROR_CATEGORIES,
  SCHEMA_VERSION,
  type CollocationEntry,
  type CompAIMemory,
  type Diagnostic,
  type ErrorCategory,
  type ErrorLedgerEntry,
  type FactoryResult,
  type LanguageRef,
  type LoadContext,
  type LoadResult,
  type ReasonCode,
} from '../types/memory'

const language = (code: string, label: string): LanguageRef => ({
  code,
  label,
  direction: 'ltr',
})

const fixture: CompAIMemory = {
  schema_version: SCHEMA_VERSION,
  language_config: {
    ui_locale: 'es',
    native_language: language('es', 'Español'),
    target_language: language('de-DE', 'Deutsch'),
  },
  pedagogy_config: { register: 'formal', domain_context: '', strictness: 'strict' },
  learner_profile: { current_level: 'A2', target_level: 'B1', focus_areas: ['grammar'] },
  error_ledger: [],
  collocations: [],
  sessions: [],
}

describe('memory types', () => {
  it('exposes the single-source error category tuple', () => {
    expect(ERROR_CATEGORIES).toEqual([
      'grammar',
      'lexis',
      'pronunciation',
      'register',
      'orthography',
      'pragmatics',
    ])
    expectTypeOf<ErrorCategory>().toEqualTypeOf<(typeof ERROR_CATEGORIES)[number]>()
  })

  it('exposes schema version 1', () => {
    expect(SCHEMA_VERSION).toBe(1)
  })

  it('keeps exactly seven top-level fields', () => {
    expect(Object.keys(fixture)).toHaveLength(7)
  })

  it('types the record and its collections as readonly', () => {
    expectTypeOf<CompAIMemory['schema_version']>().toEqualTypeOf<number>()
    expectTypeOf<CompAIMemory['error_ledger']>().toEqualTypeOf<readonly ErrorLedgerEntry[]>()
    expectTypeOf<CompAIMemory['collocations']>().toEqualTypeOf<readonly CollocationEntry[]>()
    expectTypeOf<CompAIMemory['language_config']['ui_locale']>().toEqualTypeOf<'es' | 'en'>()
  })

  it('types the transport shapes', () => {
    expectTypeOf<ReasonCode>().toEqualTypeOf<
      | 'empty_file'
      | 'invalid_json'
      | 'invalid_shape'
      | 'invalid_version'
      | 'unsupported_future_version'
      | 'language_mismatch'
      | 'repaired_field'
      | 'dropped_entries'
      | 'ui_locale_fallback'
      | 'generic_preset'
      | 'same_language_pair'
      | 'invalid_target_language_code'
    >()
    expectTypeOf<Diagnostic['code']>().toEqualTypeOf<ReasonCode>()
    expectTypeOf<FactoryResult['preset_source']>().toEqualTypeOf<'dedicated' | 'generic'>()
    expectTypeOf<LoadResult['origin']>().toEqualTypeOf<'stored' | 'factory'>()
    expectTypeOf<LoadContext['today']>().toEqualTypeOf<string>()
  })

  it('rejects a null field and an unknown enum at compile time', () => {
    const bad: CompAIMemory['pedagogy_config'] = {
      register: 'formal',
      // @ts-expect-error null is not allowed for domain_context
      domain_context: null,
      strictness: 'strict',
    }
    // @ts-expect-error 'extreme' is not a strictness value
    const badStrictness: CompAIMemory['pedagogy_config']['strictness'] = 'extreme'
    expect(bad).toBeDefined()
    expect(badStrictness).toBeDefined()
  })
})
