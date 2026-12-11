import { describe, expect, it } from 'vitest'
import {
  computeTelemetry,
  tierForCategory,
} from '../services/telemetry'
import type { CompAIMemory, ErrorLedgerEntry } from '../types/memory'
import { makeMemory } from './fixtures/memoryFixture'

function entry(overrides: Partial<ErrorLedgerEntry> & Pick<ErrorLedgerEntry, 'id'>): ErrorLedgerEntry {
  return {
    category: 'grammar',
    pattern: 'pattern',
    correction: 'correction',
    occurrences: 1,
    status: 'active',
    last_seen: '2026-12-01',
    ...overrides,
  }
}

function memoryWith(entries: readonly ErrorLedgerEntry[]): CompAIMemory {
  return makeMemory({ error_ledger: entries })
}

describe('tierForCategory', () => {
  it.each([
    ['grammar', 'grammar'],
    ['orthography', 'grammar'],
    ['lexis', 'domain_precision'],
    ['register', 'naturalness'],
    ['pragmatics', 'naturalness'],
    ['pronunciation', 'naturalness'],
  ] as const)('maps %s to %s', (category, tier) => {
    expect(tierForCategory(category)).toBe(tier)
  })
})

describe('computeTelemetry', () => {
  it('returns an all-zero snapshot for null memory', () => {
    const telemetry = computeTelemetry(null)
    expect(telemetry.recordedCorrections).toBe(0)
    expect(telemetry.errorCount).toBe(0)
    expect(telemetry.activeErrors).toBe(0)
    expect(telemetry.resolvedErrors).toBe(0)
    expect(telemetry.topPatterns).toEqual([])
    expect(telemetry.collocationCount).toBe(0)
    expect(telemetry.masteredCollocations).toBe(0)
    expect(telemetry.tiers).toHaveLength(3)
    for (const row of telemetry.tiers) {
      expect(row.active).toBe(0)
      expect(row.resolved).toBe(0)
      expect(row.total).toBe(0)
      expect(row.share).toBe(0)
    }
  })

  it('computes counts, shares, top patterns, and collocation totals', () => {
    const telemetry = computeTelemetry(
      memoryWith([
        entry({ id: 'a', category: 'grammar', occurrences: 7, last_seen: '2026-11-20' }),
        entry({
          id: 'b',
          category: 'pragmatics',
          occurrences: 7,
          last_seen: '2026-12-06',
        }),
        entry({ id: 'c', category: 'lexis', occurrences: 3 }),
        entry({ id: 'd', category: 'register', occurrences: 4, status: 'resolved' }),
        entry({ id: 'e', category: 'orthography', occurrences: 2, status: 'resolved' }),
      ]),
    )

    expect(telemetry.recordedCorrections).toBe(23)
    expect(telemetry.errorCount).toBe(5)
    expect(telemetry.activeErrors).toBe(3)
    expect(telemetry.resolvedErrors).toBe(2)
    expect(telemetry.tiers.map((row) => row.tier)).toEqual([
      'grammar',
      'naturalness',
      'domain_precision',
    ])
    expect(telemetry.tiers[0]).toMatchObject({ active: 1, resolved: 1, total: 2 })
    expect(telemetry.tiers[1]).toMatchObject({ active: 1, resolved: 1, total: 2 })
    expect(telemetry.tiers[2]).toMatchObject({ active: 1, resolved: 0, total: 1 })
    expect(telemetry.tiers[0]?.share).toBeCloseTo(0.4)
    expect(telemetry.tiers[1]?.share).toBeCloseTo(0.4)
    expect(telemetry.tiers[2]?.share).toBeCloseTo(0.2)
    expect(telemetry.topPatterns.map((item) => item.id)).toEqual(['b', 'a', 'c'])
    expect(telemetry.collocationCount).toBe(2)
    expect(telemetry.masteredCollocations).toBe(1)
  })

  it('returns an empty top-pattern list when only resolved entries exist', () => {
    const telemetry = computeTelemetry(
      memoryWith([
        entry({ id: 'a', status: 'resolved' }),
        entry({ id: 'b', status: 'resolved' }),
      ]),
    )
    expect(telemetry.activeErrors).toBe(0)
    expect(telemetry.resolvedErrors).toBe(2)
    expect(telemetry.topPatterns).toEqual([])
  })

  it('breaks ties by last_seen descending then id ascending', () => {
    const telemetry = computeTelemetry(
      memoryWith([
        entry({ id: 'z', occurrences: 5, last_seen: '2026-11-01' }),
        entry({ id: 'a', occurrences: 5, last_seen: '2026-12-01' }),
        entry({ id: 'b', occurrences: 5, last_seen: '2026-12-01' }),
      ]),
    )
    expect(telemetry.topPatterns.map((item) => item.id)).toEqual(['a', 'b', 'z'])
  })

  it('caps the top patterns at three without using the prompt budget', () => {
    const telemetry = computeTelemetry(
      memoryWith([
        entry({ id: 'a', occurrences: 6 }),
        entry({ id: 'b', occurrences: 5 }),
        entry({ id: 'c', occurrences: 4 }),
        entry({ id: 'd', occurrences: 3 }),
      ]),
    )
    expect(telemetry.topPatterns).toHaveLength(3)
  })
})
