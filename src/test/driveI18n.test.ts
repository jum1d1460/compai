import { describe, expect, it } from 'vitest'
import en from '../locales/en.json'
import es from '../locales/es.json'
import { diffDictionaries } from '../services/localeParity'
import { LOCALE_KEYS } from '../types/i18n'

const DRIVE_KEYS = [
  'drive.status.idle',
  'drive.status.syncing',
  'drive.status.saved',
  'drive.status.error',
  'drive.status.offline',
  'drive.errors.tokenExpired',
  'drive.errors.quota',
  'drive.errors.network',
  'drive.errors.api',
  'drive.errors.gisNotLoaded',
  'drive.notices.localMode',
  'drive.notices.cacheFallback',
] as const

type Dictionary = Record<string, unknown>

function leaf(dictionary: Dictionary, path: string): unknown {
  return path.split('.').reduce<unknown>((node, segment) => {
    if (typeof node !== 'object' || node === null) return undefined
    return (node as Record<string, unknown>)[segment]
  }, dictionary)
}

function without(dictionary: Dictionary, path: string): Dictionary {
  const clone = JSON.parse(JSON.stringify(dictionary)) as Dictionary
  const segments = path.split('.')
  let node: Record<string, unknown> = clone
  for (const segment of segments.slice(0, -1)) {
    node = node[segment] as Record<string, unknown>
  }
  delete node[segments[segments.length - 1] as string]
  return clone
}

describe('drive dictionary coverage', () => {
  it.each([
    ['es', es as Dictionary],
    ['en', en as Dictionary],
  ])('ships every drive leaf as a non-empty string in %s', (_locale, dictionary) => {
    for (const key of DRIVE_KEYS) {
      const value = leaf(dictionary, key)
      expect(typeof value, key).toBe('string')
      expect((value as string).trim().length, key).toBeGreaterThan(0)
    }
  })

  it('registers every key in the compile-time union', () => {
    for (const key of DRIVE_KEYS) {
      expect(LOCALE_KEYS).toContain(key)
    }
    expect(LOCALE_KEYS.length).toBeGreaterThanOrEqual(28)
  })

  it('passes the shipped parity check with zero differences', () => {
    expect(diffDictionaries(es, en)).toEqual([])
  })
})

describe('parity detection covers the new keys', () => {
  it('names the key and the deficient file when one side is missing', () => {
    const issues = diffDictionaries(without(es as Dictionary, 'drive.errors.quota'), en)
    expect(issues).toEqual([{ key: 'drive.errors.quota', file: 'es', kind: 'missing' }])
  })

  it('detects a placeholder that exists on one side only', () => {
    const withPlaceholder = JSON.parse(JSON.stringify(es)) as Dictionary
    const parent = withPlaceholder.drive as Record<string, Record<string, string>>
    parent.status.saved = 'Guardado {{count}}'

    const issues = diffDictionaries(withPlaceholder, en)
    expect(issues).toEqual([{ key: 'drive.status.saved', file: 'en', kind: 'placeholder' }])
  })

  it('detects a non-string leaf', () => {
    const broken = JSON.parse(JSON.stringify(es)) as Dictionary
    const parent = broken.drive as Record<string, Record<string, unknown>>
    parent.notices.localMode = 7

    const issues = diffDictionaries(broken, en)
    expect(issues).toEqual([{ key: 'drive.notices.localMode', file: 'es', kind: 'type' }])
  })

  it('detects an empty leaf', () => {
    const broken = JSON.parse(JSON.stringify(es)) as Dictionary
    const parent = broken.drive as Record<string, Record<string, string>>
    parent.errors.network = '   '

    const issues = diffDictionaries(broken, en)
    expect(issues).toEqual([{ key: 'drive.errors.network', file: 'es', kind: 'empty' }])
  })
})
