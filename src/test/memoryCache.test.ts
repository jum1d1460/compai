import { describe, expect, it } from 'vitest'
import { cacheKey, createLocalStorageCache } from '../store/memoryCache'
import { createDefaultMemory } from '../config/defaultMemory'

function memoryFor(code: string) {
  return createDefaultMemory(code).memory
}

describe('cacheKey', () => {
  it('builds one key per language', () => {
    expect(cacheKey('de-DE')).toBe('compai_cache_de-DE.json')
    expect(cacheKey('fr-FR')).not.toBe(cacheKey('de-DE'))
  })

  it('rejects a code that could escape the namespace', () => {
    for (const bad of ['', '..', 'de/DE', "de'DE", 'de\nDE', 'de DE']) {
      expect(() => cacheKey(bad), bad).toThrow(/invalid_language_code/)
    }
  })
})

describe('createLocalStorageCache', () => {
  it('round-trips the documented envelope', () => {
    const cache = createLocalStorageCache()
    const memory = memoryFor('de-DE')

    cache.write('de-DE', memory)

    const raw = JSON.parse(localStorage.getItem('compai_cache_de-DE.json') ?? 'null') as {
      version: number
      savedAt: string
      memory: unknown
    }
    expect(raw.version).toBe(1)
    expect(typeof raw.savedAt).toBe('string')
    expect(raw.memory).toEqual(memory)
    expect(cache.read('de-DE')).toEqual(memory)
  })

  it('isolates languages', () => {
    const cache = createLocalStorageCache()
    cache.write('de-DE', memoryFor('de-DE'))
    cache.write('fr-FR', memoryFor('fr-FR'))

    expect(cache.read('de-DE')).toEqual(memoryFor('de-DE'))
    expect(localStorage.getItem('compai_cache_fr-FR.json')).not.toBeNull()
  })

  it('returns null for an absent key', () => {
    expect(createLocalStorageCache().read('zh-CN')).toBeNull()
  })

  it.each([
    ['invalid json', 'not-json'],
    ['non-object', '42'],
    ['array', '[]'],
    ['missing memory', '{"version":1,"savedAt":"2026-12-11T00:00:00.000Z"}'],
    ['non-object memory', '{"version":1,"savedAt":"x","memory":7}'],
  ])('treats %s as absent', (_label, payload) => {
    localStorage.setItem('compai_cache_en-US.json', payload)
    expect(createLocalStorageCache().read('en-US')).toBeNull()
  })

  it('clears one language only', () => {
    const cache = createLocalStorageCache()
    cache.write('de-DE', memoryFor('de-DE'))
    cache.write('fr-FR', memoryFor('fr-FR'))

    cache.clear('de-DE')

    expect(cache.read('de-DE')).toBeNull()
    expect(cache.read('fr-FR')).not.toBeNull()
  })

  it('never throws when storage is unavailable', () => {
    const hostile = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('quota')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
      length: 0,
      clear: () => undefined,
      key: () => null,
    }

    const cache = createLocalStorageCache(hostile)
    expect(() => cache.write('de-DE', memoryFor('de-DE'))).not.toThrow()
    expect(cache.read('de-DE')).toBeNull()
    expect(() => cache.clear('de-DE')).not.toThrow()
  })
})
