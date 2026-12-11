import { describe, expect, it } from 'vitest'
import { diffDictionaries } from '../services/localeParity'

const base = {
  app: { title: 'CompAI' },
  memory: { notices: { repaired: 'Applied to {{count}} fields' } },
}

describe('diffDictionaries', () => {
  it('passes identical dictionaries', () => {
    expect(diffDictionaries(base, structuredClone(base))).toEqual([])
  })

  it('reports a key that exists in only one file', () => {
    expect(diffDictionaries(base, { app: {} })).toContainEqual({
      key: 'app.title',
      file: 'en',
      kind: 'missing',
    })
  })

  it('reports a placeholder mismatch', () => {
    const en = structuredClone(base)
    en.memory.notices.repaired = 'Applied to fields'
    expect(diffDictionaries(base, en)).toContainEqual({
      key: 'memory.notices.repaired',
      file: 'en',
      kind: 'placeholder',
    })
  })

  it('reports a non-string leaf', () => {
    const en = structuredClone(base) as unknown as { app: { title: unknown } }
    en.app.title = 42
    expect(diffDictionaries(base, en)).toContainEqual({ key: 'app.title', file: 'en', kind: 'type' })
  })

  it('reports an empty leaf', () => {
    const en = structuredClone(base)
    en.app.title = ''
    expect(diffDictionaries(base, en)).toContainEqual({ key: 'app.title', file: 'en', kind: 'empty' })
  })

  it('reports a plural-category mismatch', () => {
    const es = { items: { one: 'uno', other: 'otros' } }
    const en = { items: { one: 'one' } }
    expect(diffDictionaries(es, en)).toContainEqual({ key: 'items', file: 'en', kind: 'plural' })
  })
})
