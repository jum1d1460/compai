export type ParityKind = 'missing' | 'placeholder' | 'type' | 'empty' | 'plural'
export type ParityFile = 'es' | 'en'

export interface ParityIssue {
  readonly key: string
  readonly file: ParityFile
  readonly kind: ParityKind
}

const PLURAL_SUFFIXES = ['zero', 'one', 'two', 'few', 'many', 'other'] as const

function flatten(value: unknown, prefix = ''): Map<string, unknown> {
  const leaves = new Map<string, unknown>()
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      const path = prefix.length === 0 ? key : `${prefix}.${key}`
      for (const [childPath, childValue] of flatten(child, path)) {
        leaves.set(childPath, childValue)
      }
    }
    return leaves
  }
  if (prefix.length > 0) leaves.set(prefix, value)
  return leaves
}

function placeholders(value: string): string[] {
  return [...value.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1] ?? '').sort()
}

function pluralBases(leaves: Map<string, unknown>): Map<string, Set<string>> {
  const bases = new Map<string, Set<string>>()
  for (const key of leaves.keys()) {
    const separator = key.lastIndexOf('.')
    if (separator < 0) continue
    const suffix = key.slice(separator + 1)
    if (!(PLURAL_SUFFIXES as readonly string[]).includes(suffix)) continue
    const base = key.slice(0, separator)
    const set = bases.get(base) ?? new Set<string>()
    set.add(suffix)
    bases.set(base, set)
  }
  return bases
}

function sameSet(left: Set<string>, right: Set<string>): boolean {
  if (left.size !== right.size) return false
  for (const item of left) {
    if (!right.has(item)) return false
  }
  return true
}

export function diffDictionaries(es: unknown, en: unknown): readonly ParityIssue[] {
  const esLeaves = flatten(es)
  const enLeaves = flatten(en)
  const issues: ParityIssue[] = []
  const keys = [...new Set([...esLeaves.keys(), ...enLeaves.keys()])].sort()

  for (const key of keys) {
    const inEs = esLeaves.has(key)
    const inEn = enLeaves.has(key)
    if (!inEs || !inEn) {
      issues.push({ key, file: inEs ? 'en' : 'es', kind: 'missing' })
      continue
    }

    const esValue = esLeaves.get(key)
    const enValue = enLeaves.get(key)
    for (const [file, value] of [['es', esValue], ['en', enValue]] as const) {
      if (typeof value !== 'string') {
        issues.push({ key, file, kind: 'type' })
      } else if (value.trim().length === 0) {
        issues.push({ key, file, kind: 'empty' })
      }
    }

    if (typeof esValue === 'string' && typeof enValue === 'string') {
      if (placeholders(esValue).join('|') !== placeholders(enValue).join('|')) {
        issues.push({ key, file: 'en', kind: 'placeholder' })
      }
    }
  }

  const esPlurals = pluralBases(esLeaves)
  const enPlurals = pluralBases(enLeaves)
  for (const base of [...new Set([...esPlurals.keys(), ...enPlurals.keys()])].sort()) {
    const esSet = esPlurals.get(base) ?? new Set<string>()
    const enSet = enPlurals.get(base) ?? new Set<string>()
    if (!sameSet(esSet, enSet)) {
      issues.push({ key: base, file: esSet.size > enSet.size ? 'en' : 'es', kind: 'plural' })
    }
  }

  return issues
}
