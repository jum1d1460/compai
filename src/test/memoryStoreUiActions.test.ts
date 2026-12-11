import { beforeEach, describe, expect, it } from 'vitest'
import { createMemoryStore } from '../store/useMemoryStore'
import { makeMemory } from './fixtures/memoryFixture'
import { createFakeDrivePort } from './fixtures/storeHarness'

describe('memory store UI actions', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('marks a ledger entry resolved and removes another without mutating the record', async () => {
    const store = createMemoryStore({ drive: createFakeDrivePort(), debounceMs: 0 })
    await store.getState().loadLanguageMemory('de-DE')
    await store.getState().replaceMemory(makeMemory())
    const before = store.getState().memory

    store.getState().setErrorStatus('err-active-1', 'resolved')
    expect(
      store.getState().memory?.error_ledger.find((entry) => entry.id === 'err-active-1')?.status,
    ).toBe('resolved')
    expect(store.getState().memory?.error_ledger.find((entry) => entry.id === 'err-active-1')?.occurrences).toBe(3)

    store.getState().removeError('err-resolved-1')
    expect(
      store.getState().memory?.error_ledger.some((entry) => entry.id === 'err-resolved-1'),
    ).toBe(false)
    expect(before?.error_ledger).toHaveLength(2)
  })

  it('rejects a replace for another language', async () => {
    const store = createMemoryStore({ drive: createFakeDrivePort(), debounceMs: 0 })
    await store.getState().loadLanguageMemory('de-DE')
    await expect(
      store.getState().replaceMemory(
        makeMemory({ language_config: { target_language: { code: 'fr-FR' } } }),
      ),
    ).rejects.toThrowError(/invalid_memory_replace/)
  })

  it('rejects an invalid error status', async () => {
    const store = createMemoryStore({ drive: createFakeDrivePort(), debounceMs: 0 })
    await store.getState().loadLanguageMemory('de-DE')
    await store.getState().replaceMemory(makeMemory())
    expect(() => store.getState().setErrorStatus('err-active-1', 'nope' as never)).toThrowError(
      /invalid_error_status/,
    )
  })
})
