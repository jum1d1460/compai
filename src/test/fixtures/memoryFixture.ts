import { createDefaultMemory } from '../../config/defaultMemory'
import type {
  CollocationEntry,
  CompAIMemory,
  ErrorLedgerEntry,
} from '../../types/memory'

export type DeepPartial<T> = T extends readonly (infer U)[]
  ? readonly DeepPartial<U>[]
  : T extends object
    ? { readonly [K in keyof T]?: DeepPartial<T[K]> }
    : T

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function deepFreeze<T>(value: T): T {
  if (Array.isArray(value)) {
    return Object.freeze(value.map((item) => deepFreeze(item))) as T
  }
  if (isPlainObject(value)) {
    const record = value as Record<string, unknown>
    const frozen: Record<string, unknown> = {}
    for (const key of Object.keys(record)) {
      frozen[key] = deepFreeze(record[key])
    }
    return Object.freeze(frozen) as T
  }
  return value
}

function mergeValue(base: unknown, override: unknown): unknown {
  if (override === undefined) return base
  if (isPlainObject(base) && isPlainObject(override)) {
    const merged: Record<string, unknown> = { ...base }
    for (const [key, value] of Object.entries(override)) {
      if (value === undefined) continue
      merged[key] = mergeValue(base[key], value)
    }
    return merged
  }
  return override
}

const ACTIVE_ERROR: ErrorLedgerEntry = {
  id: 'err-active-1',
  category: 'grammar',
  pattern: 'der Hund',
  correction: 'den Hund',
  occurrences: 3,
  status: 'active',
  last_seen: '2026-12-01',
}

const RESOLVED_ERROR: ErrorLedgerEntry = {
  id: 'err-resolved-1',
  category: 'lexis',
  pattern: 'das Tor',
  correction: 'die Tür',
  occurrences: 4,
  status: 'resolved',
  last_seen: '2026-11-20',
}

const LEARNING_COLLOCATION: CollocationEntry = {
  id: 'coll-learning-1',
  expression: 'ins Kino gehen',
  meaning: 'ir al cine',
  status: 'learning',
}

const MASTERED_COLLOCATION: CollocationEntry = {
  id: 'coll-mastered-1',
  expression: 'auf jeden Fall',
  meaning: 'en cualquier caso',
  status: 'mastered',
}

function fixtureBase(): CompAIMemory {
  const { memory } = createDefaultMemory('de-DE')
  return {
    ...memory,
    error_ledger: [ACTIVE_ERROR, RESOLVED_ERROR],
    collocations: [LEARNING_COLLOCATION, MASTERED_COLLOCATION],
  }
}

export function makeMemory(overrides: DeepPartial<CompAIMemory> = {}): CompAIMemory {
  return deepFreeze(mergeValue(fixtureBase(), overrides) as CompAIMemory)
}
