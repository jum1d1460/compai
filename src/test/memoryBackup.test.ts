import { describe, expect, it } from 'vitest'
import { serializeMemoryForDrive } from '../services/googleDrive'
import { validateBackup } from '../services/memoryBackup'
import { makeMemory } from './fixtures/memoryFixture'

const OPTIONS = {
  langCode: 'de-DE',
  uiLocale: 'en' as const,
  nativeLanguage: { code: 'es', label: 'Español', direction: 'ltr' as const },
  today: '2026-12-11',
}

describe('validateBackup', () => {
  it('accepts a complete matching backup', () => {
    const raw = serializeMemoryForDrive(makeMemory())
    const result = validateBackup(raw, OPTIONS)
    expect(result.outcome).toBe('valid')
    expect(result.memory?.language_config.target_language.code).toBe('de-DE')
  })

  it('rejects an empty object instead of repairing it into defaults', () => {
    const result = validateBackup('{}', OPTIONS)
    expect(result.outcome).toBe('invalid')
    expect(result.memory).toBeNull()
  })

  it('rejects a foreign-language backup', () => {
    const raw = serializeMemoryForDrive(
      makeMemory({ language_config: { target_language: { code: 'fr-FR' } } }),
    )
    const result = validateBackup(raw, OPTIONS)
    expect(result.outcome).toBe('language_mismatch')
    expect(result.memory).toBeNull()
  })

  it('marks field-level repairs as repaired', () => {
    const raw = serializeMemoryForDrive(makeMemory({ schema_version: 0 }))
    const result = validateBackup(raw, OPTIONS)
    expect(result.outcome).toBe('repaired')
    expect(result.memory).not.toBeNull()
  })

  it('marks dropped entries as repaired', () => {
    const payload = JSON.parse(serializeMemoryForDrive(makeMemory())) as Record<string, unknown>
    payload.error_ledger = [{ invalid: true }]
    const result = validateBackup(JSON.stringify(payload), OPTIONS)
    expect(result.outcome).toBe('repaired')
    expect(result.memory).not.toBeNull()
  })
})
