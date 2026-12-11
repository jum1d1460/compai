import type { CompAIMemory } from '../types/memory'

export interface MemoryCachePort {
  read(langCode: string): unknown
  write(langCode: string, memory: CompAIMemory): void
  clear(langCode: string): void
}

export interface CacheStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export const CACHE_KEY_PREFIX = 'compai_cache_'
export const CACHE_ENVELOPE_VERSION = 1

const LANGUAGE_CODE = /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/

export function cacheKey(langCode: string): string {
  if (typeof langCode !== 'string' || !LANGUAGE_CODE.test(langCode)) {
    throw new TypeError(`invalid_language_code: ${String(langCode)} cannot name a cache key`)
  }
  return `${CACHE_KEY_PREFIX}${langCode}.json`
}

function resolveStorage(): CacheStorage | null {
  try {
    const candidate = globalThis.localStorage as CacheStorage | undefined
    return candidate ?? null
  } catch {
    return null
  }
}

export function createLocalStorageCache(storage?: CacheStorage): MemoryCachePort {
  const target = (): CacheStorage | null => storage ?? resolveStorage()

  return {
    read(langCode: string): unknown {
      const key = cacheKey(langCode)
      const store = target()
      if (store === null) return null
      let raw: string | null
      try {
        raw = store.getItem(key)
      } catch {
        return null
      }
      if (raw === null) return null

      let parsed: unknown
      try {
        parsed = JSON.parse(raw)
      } catch {
        return null
      }
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null

      const envelope = parsed as { version?: unknown; memory?: unknown }
      if (envelope.version !== CACHE_ENVELOPE_VERSION) return null
      const memory = envelope.memory
      if (typeof memory !== 'object' || memory === null || Array.isArray(memory)) return null
      return memory
    },

    write(langCode: string, memory: CompAIMemory): void {
      const key = cacheKey(langCode)
      const store = target()
      if (store === null) return
      const envelope = {
        version: CACHE_ENVELOPE_VERSION,
        savedAt: new Date().toISOString(),
        memory,
      }
      try {
        store.setItem(key, JSON.stringify(envelope))
      } catch {
        /* a full or blocked storage leaves the session unaffected */
      }
    },

    clear(langCode: string): void {
      const key = cacheKey(langCode)
      const store = target()
      if (store === null) return
      try {
        store.removeItem(key)
      } catch {
        /* nothing to undo */
      }
    },
  }
}
