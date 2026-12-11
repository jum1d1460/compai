import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryStore, type MemoryStoreDeps } from '../store/useMemoryStore'
import { createLocalStorageCache } from '../store/memoryCache'
import { createDefaultMemory } from '../config/defaultMemory'
import type { MemoryUpdates } from '../types/llm'
import type { CompAIMemory } from '../types/memory'
import {
  FIXED_MODIFIED_TIME,
  clearBrowserStorage,
  createFakeDrivePort,
  deferred,
  makeLoadResult,
} from './fixtures/storeHarness'

const updates = (partial: Partial<MemoryUpdates> = {}): MemoryUpdates => ({
  new_errors: [],
  suggested_collocations: [],
  ...partial,
})

function makeStore(overrides: Partial<MemoryStoreDeps> = {}) {
  return createMemoryStore({
    drive: createFakeDrivePort(),
    debounceMs: 0,
    now: () => '2026-12-11',
    ...overrides,
  })
}

async function loaded(langCode = 'de-DE', overrides: Partial<MemoryStoreDeps> = {}) {
  const store = makeStore(overrides)
  await store.getState().connectDrive({ accessToken: 'token' })
  await store.getState().loadLanguageMemory(langCode)
  return store
}

const ledgerOf = (memory: CompAIMemory | null) => memory?.error_ledger ?? []

beforeEach(() => {
  clearBrowserStorage()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('loadLanguageMemory', () => {
  it('adopts the Drive record and its metadata', async () => {
    const store = await loaded('de-DE')
    const state = store.getState()

    expect(state.memory?.language_config.target_language.code).toBe('de-DE')
    expect(state.origin).toBe('stored')
    expect(state.driveFileId).toBe('file-de-DE')
    expect(state.lastSyncedAt).toBe(FIXED_MODIFIED_TIME)
    expect(state.syncStatus).toBe('idle')
    expect(state.diagnostics).toEqual([])
  })

  it('builds a factory record in local mode with zero requests', async () => {
    const port = createFakeDrivePort()
    const store = makeStore({ drive: port })

    await store.getState().loadLanguageMemory('fr-FR')

    const state = store.getState()
    expect(port.calls).toHaveLength(0)
    expect(state.origin).toBe('factory')
    expect(state.syncStatus).toBe('offline')
    expect(state.noticeKey).toBe('drive.notices.localMode')
    expect(state.errorKey).toBeNull()
  })

  it('rejects an empty language code without changing state', async () => {
    const store = makeStore()
    await expect(store.getState().loadLanguageMemory('')).rejects.toThrow(
      /invalid_target_language_code/,
    )
    expect(store.getState().memory).toBeNull()
    expect(store.getState().activeRequestId).toBe(0)
  })

  it('adopts a valid cached record in local mode', async () => {
    const cache = createLocalStorageCache()
    cache.write('fr-FR', createDefaultMemory('fr-FR').memory)

    const store = makeStore({ cache })
    await store.getState().loadLanguageMemory('fr-FR')

    expect(store.getState().memory?.language_config.target_language.code).toBe('fr-FR')
    expect(store.getState().noticeKey).toBe('drive.notices.cacheFallback')
    expect(store.getState().syncStatus).toBe('offline')
  })

  it('falls back to the cache on a network failure', async () => {
    const cache = createLocalStorageCache()
    cache.write('fr-FR', createDefaultMemory('fr-FR').memory)

    const store = makeStore({
      cache,
      drive: createFakeDrivePort({
        onFind: async () => ({
          ok: false,
          error: Object.assign(new Error('drive.errors.network'), {
            name: 'DriveError',
            code: 'NETWORK_ERROR',
            i18nKey: 'drive.errors.network',
          }) as never,
        }),
      }),
    })
    await store.getState().connectDrive({ accessToken: 'token' })
    await store.getState().loadLanguageMemory('fr-FR')

    expect(store.getState().memory?.language_config.target_language.code).toBe('fr-FR')
    expect(store.getState().syncStatus).toBe('error')
    expect(store.getState().errorKey).toBe('drive.errors.network')
    expect(store.getState().noticeKey).toBe('drive.notices.cacheFallback')
  })

  it('does not fall back on a 401', async () => {
    const cache = createLocalStorageCache()
    cache.write('fr-FR', createDefaultMemory('fr-FR').memory)

    const store = makeStore({
      cache,
      drive: createFakeDrivePort({
        onFind: async () => ({
          ok: false,
          error: Object.assign(new Error('drive.errors.tokenExpired'), {
            name: 'DriveError',
            code: 'TOKEN_EXPIRED_401',
            i18nKey: 'drive.errors.tokenExpired',
          }) as never,
        }),
      }),
    })
    await store.getState().connectDrive({ accessToken: 'token' })
    await store.getState().loadLanguageMemory('fr-FR')

    expect(store.getState().memory).toBeNull()
    expect(store.getState().syncStatus).toBe('error')
    expect(store.getState().errorKey).toBe('drive.errors.tokenExpired')
  })
})

describe('merging errors', () => {
  it('appends one entry for a new pattern', async () => {
    const store = await loaded()
    store.getState().applyTurnUpdates(
      updates({ new_errors: [{ category: 'lexis', pattern: 'make a photo', correction: 'take a photo' }] }),
    )

    const ledger = ledgerOf(store.getState().memory)
    expect(ledger).toHaveLength(1)
    expect(ledger[0]?.occurrences).toBe(1)
    expect(ledger[0]?.status).toBe('active')
    expect(ledger[0]?.last_seen).toBe('2026-12-11')
    expect(ledger[0]?.correction).toBe('take a photo')
    expect(ledger[0]?.id.startsWith('err_')).toBe(true)
  })

  it('increments a matching pattern across case and whitespace', async () => {
    const store = await loaded()
    store
      .getState()
      .applyTurnUpdates(
        updates({ new_errors: [{ category: 'grammar', pattern: 'ich habe gegangen', correction: 'ich bin gegangen' }] }),
      )
    store
      .getState()
      .applyTurnUpdates(
        updates({ new_errors: [{ category: 'grammar', pattern: '  ICH HABE GEGANGEN  ', correction: 'ich bin gegangen' }] }),
      )

    const ledger = ledgerOf(store.getState().memory)
    expect(ledger).toHaveLength(1)
    expect(ledger[0]?.occurrences).toBe(2)
  })

  it('reactivates a resolved entry keeping its id', async () => {
    const store = await loaded()
    store
      .getState()
      .applyTurnUpdates(
        updates({ new_errors: [{ category: 'grammar', pattern: 'ich habe gegangen', correction: 'ich bin gegangen' }] }),
      )
    const original = ledgerOf(store.getState().memory)[0]
    expect(original).toBeDefined()

    const resolved = {
      ...store.getState().memory!,
      error_ledger: [{ ...original!, status: 'resolved' as const }],
    }
    store.setState({ memory: resolved })

    store
      .getState()
      .applyTurnUpdates(
        updates({ new_errors: [{ category: 'grammar', pattern: 'Ich habe gegangen', correction: 'ich bin gegangen' }] }),
      )

    const entry = ledgerOf(store.getState().memory)[0]
    expect(entry?.id).toBe(original?.id)
    expect(entry?.status).toBe('active')
    expect(entry?.occurrences).toBe(2)
  })

  it('counts duplicates inside one batch once', async () => {
    const store = await loaded()
    store.getState().applyTurnUpdates(
      updates({
        new_errors: [
          { category: 'lexis', pattern: 'make a photo', correction: 'take a photo' },
          { category: 'lexis', pattern: 'MAKE A PHOTO', correction: 'take a picture' },
        ],
      }),
    )

    const ledger = ledgerOf(store.getState().memory)
    expect(ledger).toHaveLength(1)
    expect(ledger[0]?.occurrences).toBe(2)
    expect(ledger[0]?.correction).toBe('take a picture')
  })

  it('does not fold locale-specific characters', async () => {
    const store = await loaded()
    store.getState().applyTurnUpdates(
      updates({ new_errors: [{ category: 'orthography', pattern: 'Straße', correction: 'Strasse' }] }),
    )
    store.getState().applyTurnUpdates(
      updates({ new_errors: [{ category: 'orthography', pattern: 'STRASSE', correction: 'Strasse' }] }),
    )

    expect(ledgerOf(store.getState().memory)).toHaveLength(2)
  })

  it('drops an empty normalized pattern', async () => {
    const store = await loaded()
    store
      .getState()
      .applyTurnUpdates(updates({ new_errors: [{ category: 'lexis', pattern: '   ', correction: 'x' }] }))

    expect(ledgerOf(store.getState().memory)).toHaveLength(0)
    expect(store.getState().isDirty).toBe(false)
  })

  it('never mutates the input record', async () => {
    const store = await loaded()
    const before = JSON.parse(JSON.stringify(store.getState().memory)) as CompAIMemory
    const reference = store.getState().memory

    store
      .getState()
      .applyTurnUpdates(
        updates({ new_errors: [{ category: 'grammar', pattern: 'a b', correction: 'b' }] }),
      )

    expect(reference).toEqual(before)
    expect(store.getState().memory).not.toBe(reference)
  })
})

describe('merging collocations', () => {
  it('keeps an existing collocation untouched', async () => {
    const store = await loaded()
    store
      .getState()
      .applyTurnUpdates(
        updates({ suggested_collocations: [{ expression: 'make a photo', meaning: 'take a picture' }] }),
      )
    const first = store.getState().memory?.collocations[0]

    store
      .getState()
      .applyTurnUpdates(
        updates({ suggested_collocations: [{ expression: '  Make A Photo  ', meaning: 'other meaning' }] }),
      )

    const collocations = store.getState().memory?.collocations ?? []
    expect(collocations).toHaveLength(1)
    expect(collocations[0]).toEqual(first)
  })

  it('appends a learning collocation with a stable id and collapses duplicates', async () => {
    const store = await loaded()
    store.getState().applyTurnUpdates(
      updates({
        suggested_collocations: [
          { expression: 'on the fence', meaning: 'undecided' },
          { expression: 'ON THE FENCE', meaning: 'undecided' },
        ],
      }),
    )

    const collocations = store.getState().memory?.collocations ?? []
    expect(collocations).toHaveLength(1)
    expect(collocations[0]?.status).toBe('learning')
    expect(collocations[0]?.id.startsWith('col_')).toBe(true)
  })

  it('drops a collocation without a meaning', async () => {
    const store = await loaded()
    store
      .getState()
      .applyTurnUpdates(updates({ suggested_collocations: [{ expression: 'x', meaning: '  ' }] }))

    expect(store.getState().memory?.collocations).toHaveLength(0)
  })

  it('is order independent for entries and identifiers', async () => {
    const a = await loaded()
    const b = await loaded()

    a.getState().applyTurnUpdates(
      updates({
        new_errors: [
          { category: 'lexis', pattern: 'one', correction: '1' },
          { category: 'grammar', pattern: 'two', correction: '2' },
        ],
        suggested_collocations: [
          { expression: 'alpha', meaning: 'a' },
          { expression: 'beta', meaning: 'b' },
        ],
      }),
    )
    b.getState().applyTurnUpdates(
      updates({
        new_errors: [
          { category: 'grammar', pattern: 'two', correction: '2' },
          { category: 'lexis', pattern: 'one', correction: '1' },
        ],
        suggested_collocations: [
          { expression: 'beta', meaning: 'b' },
          { expression: 'alpha', meaning: 'a' },
        ],
      }),
    )

    expect(a.getState().memory?.error_ledger).toEqual(b.getState().memory?.error_ledger)
    expect(a.getState().memory?.collocations).toEqual(b.getState().memory?.collocations)
  })
})

describe('applyTurnUpdates scheduling', () => {
  it('is a no-op for an empty batch', async () => {
    const store = await loaded()
    const before = store.getState().memory

    store.getState().applyTurnUpdates(updates())

    expect(store.getState().memory).toBe(before)
    expect(store.getState().isDirty).toBe(false)
  })

  it('writes the cache on an effective change', async () => {
    const cache = createLocalStorageCache()
    const store = await loaded('de-DE', { cache })

    store
      .getState()
      .applyTurnUpdates(updates({ new_errors: [{ category: 'lexis', pattern: 'p', correction: 'c' }] }))

    expect(cache.read('de-DE')).not.toBeNull()
    expect(store.getState().isDirty).toBe(true)
  })
})

describe('updatePedagogyConfig', () => {
  it('applies a valid partial patch immutably', async () => {
    const store = await loaded()
    await store.getState().updatePedagogyConfig({ register: 'casual', current_level: 'C1' })

    expect(store.getState().memory?.pedagogy_config.register).toBe('casual')
    expect(store.getState().memory?.learner_profile.current_level).toBe('C1')
    expect(store.getState().memory?.pedagogy_config.strictness).toBe('strict')
  })

  it.each([
    ['register', { register: 'shouty' }],
    ['strictness', { strictness: 'very' }],
    ['level', { current_level: 'Z9' }],
    ['domain', { domain_context: 7 }],
    ['unknown key', { nonsense: true }],
  ])('rejects an invalid %s patch without changing state', async (_label, patch) => {
    const store = await loaded()
    const before = store.getState().memory

    await expect(
      store.getState().updatePedagogyConfig(patch as never),
    ).rejects.toThrow(/invalid_pedagogy_patch/)
    expect(store.getState().memory).toBe(before)
  })
})

describe('debounced serialized writes', () => {
  it('coalesces three changes into one write', async () => {
    vi.useFakeTimers()
    const port = createFakeDrivePort()
    const store = makeStore({ drive: port, debounceMs: 1500 })
    await store.getState().connectDrive({ accessToken: 'token' })
    await store.getState().loadLanguageMemory('de-DE')

    for (const pattern of ['a', 'b', 'c']) {
      store
        .getState()
        .applyTurnUpdates(updates({ new_errors: [{ category: 'lexis', pattern, correction: 'x' }] }))
    }

    expect(port.calls.filter((call) => call.method === 'saveMemoryFile')).toHaveLength(0)

    await vi.advanceTimersByTimeAsync(1500)

    const saves = port.calls.filter((call) => call.method === 'saveMemoryFile')
    expect(saves).toHaveLength(1)
    expect(saves[0]?.memory?.error_ledger).toHaveLength(3)
    expect(store.getState().syncStatus).toBe('saved')
  })

  it('issues at most one trailing write', async () => {
    vi.useFakeTimers()
    const gate = deferred<{ ok: true; data: { fileId: string; modifiedTime: string } }>()
    const port = createFakeDrivePort({ onSave: () => gate.promise })
    const store = makeStore({ drive: port, debounceMs: 10 })
    await store.getState().connectDrive({ accessToken: 'token' })
    await store.getState().loadLanguageMemory('de-DE')

    store.getState().applyTurnUpdates(updates({ new_errors: [{ category: 'lexis', pattern: 'a', correction: 'x' }] }))
    await vi.advanceTimersByTimeAsync(10)
    expect(port.calls.filter((call) => call.method === 'saveMemoryFile')).toHaveLength(1)

    store.getState().applyTurnUpdates(updates({ new_errors: [{ category: 'lexis', pattern: 'b', correction: 'x' }] }))
    await vi.advanceTimersByTimeAsync(10)
    expect(port.calls.filter((call) => call.method === 'saveMemoryFile')).toHaveLength(1)

    gate.resolve({ ok: true, data: { fileId: 'file-de-DE', modifiedTime: FIXED_MODIFIED_TIME } })
    await vi.advanceTimersByTimeAsync(0)

    expect(port.calls.filter((call) => call.method === 'saveMemoryFile')).toHaveLength(2)
  })

  it('never moves lastSyncedAt backwards', async () => {
    const port = createFakeDrivePort({
      onSave: async (_token, fileId) => ({
        ok: true,
        data: { fileId, modifiedTime: '2026-12-01T00:00:00.000Z' },
      }),
    })
    const store = await loaded('de-DE', { drive: port })
    expect(store.getState().lastSyncedAt).toBe(FIXED_MODIFIED_TIME)

    store.getState().applyTurnUpdates(updates({ new_errors: [{ category: 'lexis', pattern: 'a', correction: 'x' }] }))
    await store.getState().flushPendingSync()

    expect(store.getState().lastSyncedAt).toBe(FIXED_MODIFIED_TIME)
  })

  it('flushes on demand and keeps the snapshot in local mode', async () => {
    const port = createFakeDrivePort()
    const store = makeStore({ drive: port })
    await store.getState().loadLanguageMemory('de-DE')
    store.getState().applyTurnUpdates(updates({ new_errors: [{ category: 'lexis', pattern: 'a', correction: 'x' }] }))

    await store.getState().flushPendingSync()

    expect(port.calls).toHaveLength(0)
    expect(store.getState().isDirty).toBe(true)
  })
})

describe('retrySync', () => {
  it('re-sends the retained snapshot once and then succeeds', async () => {
    let attempt = 0
    const port = createFakeDrivePort({
      onSave: async (_token, fileId) => {
        attempt += 1
        if (attempt === 1) {
          return {
            ok: false,
            error: Object.assign(new Error('drive.errors.quota'), {
              name: 'DriveError',
              code: 'QUOTA_OR_RATE_429',
              i18nKey: 'drive.errors.quota',
              httpStatus: 429,
            }) as never,
          }
        }
        return { ok: true, data: { fileId, modifiedTime: FIXED_MODIFIED_TIME } }
      },
    })
    const store = await loaded('de-DE', { drive: port })

    store.getState().applyTurnUpdates(updates({ new_errors: [{ category: 'lexis', pattern: 'a', correction: 'x' }] }))
    await store.getState().flushPendingSync()

    expect(store.getState().syncStatus).toBe('error')
    expect(store.getState().errorKey).toBe('drive.errors.quota')

    await store.getState().retrySync()

    expect(store.getState().syncStatus).toBe('saved')
    expect(store.getState().errorKey).toBeNull()
    expect(port.calls.filter((call) => call.method === 'saveMemoryFile')).toHaveLength(2)
  })

  it('is a no-op when nothing is pending', async () => {
    const port = createFakeDrivePort()
    const store = await loaded('de-DE', { drive: port })
    await store.getState().retrySync()
    expect(port.calls.filter((call) => call.method === 'saveMemoryFile')).toHaveLength(0)
  })
})

describe('language switch isolation', () => {
  it('discards a load that resolves after the switch', async () => {
    const de = deferred<never>()
    const fr = deferred<never>()
    const port = createFakeDrivePort({
      onFind: async (_token, langCode) =>
        langCode === 'de-DE' ? (de.promise as never) : (fr.promise as never),
    })
    const store = makeStore({ drive: port })
    await store.getState().connectDrive({ accessToken: 'token' })

    const first = store.getState().loadLanguageMemory('de-DE')
    const second = store.getState().loadLanguageMemory('fr-FR')

    fr.resolve({ ok: true, data: makeLoadResult('fr-FR') } as never)
    de.resolve({ ok: true, data: makeLoadResult('de-DE') } as never)
    await Promise.all([first, second])

    expect(store.getState().activeTargetLang).toBe('fr-FR')
    expect(store.getState().memory?.language_config.target_language.code).toBe('fr-FR')
  })

  it('applies only the newest load for the same language', async () => {
    const first = deferred<never>()
    const second = deferred<never>()
    const port = createFakeDrivePort({
      onFind: async () => (first.promise as never),
    })
    const store = makeStore({ drive: port })
    await store.getState().connectDrive({ accessToken: 'token' })

    const a = store.getState().loadLanguageMemory('de-DE')
    port.findOrCreateMemoryFile = async () => second.promise as never
    const b = store.getState().loadLanguageMemory('de-DE')

    second.resolve({
      ok: true,
      data: makeLoadResult('de-DE', { fileId: 'newest' }),
    } as never)
    first.resolve({ ok: true, data: makeLoadResult('de-DE', { fileId: 'stale' }) } as never)
    await Promise.all([a, b])

    expect(store.getState().driveFileId).toBe('newest')
  })

  it('flushes the previous language before switching and keeps the new state intact', async () => {
    const save = deferred<{ ok: true; data: { fileId: string; modifiedTime: string } }>()
    const port = createFakeDrivePort({ onSave: () => save.promise })
    const store = await loaded('de-DE', { drive: port })

    store.getState().applyTurnUpdates(updates({ new_errors: [{ category: 'lexis', pattern: 'a', correction: 'x' }] }))
    const switching = store.getState().loadLanguageMemory('fr-FR')

    expect(port.calls.filter((call) => call.method === 'saveMemoryFile')).toHaveLength(1)
    await switching

    const frenchBefore = {
      syncStatus: store.getState().syncStatus,
      lastSyncedAt: store.getState().lastSyncedAt,
      driveFileId: store.getState().driveFileId,
    }

    save.resolve({ ok: true, data: { fileId: 'file-de-DE', modifiedTime: '2026-12-11T12:00:00.000Z' } })
    await Promise.resolve()
    await Promise.resolve()

    expect({
      syncStatus: store.getState().syncStatus,
      lastSyncedAt: store.getState().lastSyncedAt,
      driveFileId: store.getState().driveFileId,
    }).toEqual(frenchBefore)
  })

  it('short-circuits the same language unless forced', async () => {
    const port = createFakeDrivePort()
    const store = await loaded('de-DE', { drive: port })
    const callsBefore = port.calls.length

    await store.getState().loadLanguageMemory('de-DE')
    expect(port.calls).toHaveLength(callsBefore)

    await store.getState().loadLanguageMemory('de-DE', { force: true })
    expect(port.calls.length).toBe(callsBefore + 1)
  })
})

describe('lifecycle', () => {
  it('materialises the file and flushes when connecting after local work', async () => {
    const port = createFakeDrivePort()
    const store = makeStore({ drive: port })
    await store.getState().loadLanguageMemory('de-DE')
    store.getState().applyTurnUpdates(updates({ new_errors: [{ category: 'lexis', pattern: 'a', correction: 'x' }] }))

    await store.getState().connectDrive({ accessToken: 'token' })

    expect(store.getState().driveFileId).toBe('file-de-DE')
    expect(store.getState().syncStatus).toBe('saved')
    const saves = port.calls.filter((call) => call.method === 'saveMemoryFile')
    expect(saves).toHaveLength(1)
    expect(saves[0]?.fileId).toBe('file-de-DE')
  })

  it('disconnects without losing memory', async () => {
    const store = await loaded('de-DE')
    store.getState().disconnectDrive()

    expect(store.getState().driveSession).toBeNull()
    expect(store.getState().driveFileId).toBeNull()
    expect(store.getState().syncStatus).toBe('offline')
    expect(store.getState().memory).not.toBeNull()
  })

  it('resets timers, token, and the active cache key', async () => {
    const cache = createLocalStorageCache()
    const store = await loaded('de-DE', { cache })
    expect(cache.read('de-DE')).not.toBeNull()

    store.getState().reset()

    expect(store.getState().memory).toBeNull()
    expect(store.getState().driveSession).toBeNull()
    expect(store.getState().syncStatus).toBe('idle')
    expect(cache.read('de-DE')).toBeNull()
  })

  it('rejects a blank token', async () => {
    const store = makeStore()
    await expect(store.getState().connectDrive({ accessToken: ' ' })).rejects.toThrow(/invalid_token/)
  })

  it('rejects an invalid debounce', () => {
    expect(() => makeStore({ debounceMs: -1 })).toThrow(/invalid_memory_store_config/)
    expect(() => makeStore({ debounceMs: Number.NaN })).toThrow(/invalid_memory_store_config/)
  })
})
