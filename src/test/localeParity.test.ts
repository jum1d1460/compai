import { describe, expect, it } from 'vitest'
import en from '../locales/en.json'
import es from '../locales/es.json'

type Dict = { readonly [key: string]: string | Dict }

function flatten(dictionary: Dict, prefix = ''): Map<string, string> {
  const leaves = new Map<string, string>()
  for (const [key, value] of Object.entries(dictionary)) {
    const path = prefix.length === 0 ? key : `${prefix}.${key}`
    if (typeof value === 'string') {
      leaves.set(path, value)
    } else {
      for (const [childPath, childValue] of flatten(value, path)) {
        leaves.set(childPath, childValue)
      }
    }
  }
  return leaves
}

function placeholders(value: string): string[] {
  return [...value.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1] ?? '').sort()
}

describe('locale parity', () => {
  const esLeaves = flatten(es as Dict)
  const enLeaves = flatten(en as Dict)

  it('ships the same key set', () => {
    expect([...esLeaves.keys()].sort()).toEqual([...enLeaves.keys()].sort())
  })

  it('uses the same placeholders per key', () => {
    for (const [key, value] of esLeaves) {
      expect(placeholders(enLeaves.get(key) ?? ''), key).toEqual(placeholders(value))
    }
  })

  it('has only non-empty string leaves', () => {
    for (const leaves of [esLeaves, enLeaves]) {
      for (const [key, value] of leaves) {
        expect(typeof value, key).toBe('string')
        expect(value.trim().length, key).toBeGreaterThan(0)
      }
    }
  })
})
