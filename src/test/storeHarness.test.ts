import { beforeEach, describe, expect, it } from 'vitest'
import {
  FIXED_MODIFIED_TIME,
  clearBrowserStorage,
  createFakeDrivePort,
  deferred,
  makeLoadResult,
} from './fixtures/storeHarness'

describe('storeHarness', () => {
  beforeEach(() => {
    clearBrowserStorage()
  })

  it('clears browser storage', () => {
    localStorage.setItem('compai_settings_v1', '{}')
    clearBrowserStorage()
    expect(localStorage.getItem('compai_settings_v1')).toBeNull()
  })

  it('builds a load result for a language', () => {
    const result = makeLoadResult('de-DE')
    expect(result.fileId).toBe('file-de-DE')
    expect(result.modifiedTime).toBe(FIXED_MODIFIED_TIME)
    expect(result.memory.language_config.target_language.code).toBe('de-DE')
    expect(result.origin).toBe('stored')
  })

  it('records calls and resolves defaults', async () => {
    const port = createFakeDrivePort()

    const found = await port.findOrCreateMemoryFile('token', 'fr-FR')
    expect(found.ok).toBe(true)
    expect(port.calls).toHaveLength(1)
    expect(port.calls[0]?.method).toBe('findOrCreateMemoryFile')
    expect(port.calls[0]?.langCode).toBe('fr-FR')
  })

  it('lets a test script each outcome', async () => {
    const port = createFakeDrivePort({
      onSave: async (token, fileId) => ({ ok: true, data: { fileId, modifiedTime: token } }),
    })
    const result = await port.saveMemoryFile('2026-12-11T11:00:00.000Z', 'file-1', makeLoadResult('de-DE').memory)

    expect(result.ok && result.data.modifiedTime).toBe('2026-12-11T11:00:00.000Z')
  })

  it('exposes a deferred promise', async () => {
    const gate = deferred<number>()
    const settled = gate.promise
    gate.resolve(7)
    await expect(settled).resolves.toBe(7)
  })
})
