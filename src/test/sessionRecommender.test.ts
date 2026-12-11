import { describe, expect, it } from 'vitest'
import {
  buildDailyRecommendations,
  pickDailyRecommendation,
} from '../services/sessionRecommender'
import type { ErrorLedgerEntry, StudySession } from '../types/memory'
import { makeMemory } from './fixtures/memoryFixture'

function error(overrides: Partial<ErrorLedgerEntry> = {}): ErrorLedgerEntry {
  return {
    id: 'err',
    category: 'grammar',
    pattern: 'ich habe gegangen',
    correction: 'ich bin gegangen',
    occurrences: 1,
    status: 'active',
    last_seen: '2026-12-01',
    ...overrides,
  }
}

function session(date: string, contents: readonly string[], id = `ses-${date}`): StudySession {
  return {
    id,
    date,
    turns: contents.map((content, index) => ({
      id: `${id}-turn-${index}`,
      role: 'learner',
      content,
    })),
  }
}

describe('buildDailyRecommendations', () => {
  it('ranks active errors by occurrences, last_seen, and identifier', () => {
    const memory = makeMemory({
      error_ledger: [
        error({ id: 'old-strong', occurrences: 7, last_seen: '2026-12-01' }),
        error({ id: 'new-strong', occurrences: 7, last_seen: '2026-12-06' }),
        error({ id: 'weak', occurrences: 2, last_seen: '2026-12-10' }),
        error({ id: 'resolved', occurrences: 99, status: 'resolved' }),
      ],
    })

    const recommendations = buildDailyRecommendations(memory)

    expect(recommendations.slice(0, 3).map((entry) => entry.key)).toEqual([
      'error:new-strong',
      'error:old-strong',
      'error:weak',
    ])
    expect(recommendations.every((entry) => entry.key !== 'error:resolved')).toBe(true)
  })

  it('uses the latest session and its last learner turn for continuity', () => {
    const memory = makeMemory({
      error_ledger: [],
      sessions: [
        session('2026-12-02', ['Ein altes Thema.']),
        {
          id: 'latest',
          date: '2026-12-10',
          turns: [
            { id: 'l-1', role: 'learner', content: 'Erster Satz.' },
            {
              id: 'l-2',
              role: 'learner',
              content: '  Gestern   habe ich über Architektur gesprochen.  ',
            },
          ],
        },
      ],
    })

    const [first] = buildDailyRecommendations(memory)

    expect(first?.kind).toBe('continuity')
    expect(first?.topic).toBe('Gestern habe ich über Architektur gesprochen.')
    expect(first?.promptInstruction).toContain('Gestern habe ich über Architektur gesprochen.')
  })

  it('collapses whitespace and truncates a long continuity topic at 120 characters', () => {
    const memory = makeMemory({
      error_ledger: [],
      sessions: [session('2026-12-10', [`  ${'wort '.repeat(40)}  `])],
    })

    const [first] = buildDailyRecommendations(memory)

    expect(first?.topic).not.toBeNull()
    expect(first?.topic?.length).toBe(121)
    expect(first?.topic?.endsWith('…')).toBe(true)
    expect(first?.topic).not.toContain('  ')
  })

  it('adds one domain suggestion only when the domain is non-empty', () => {
    const withDomain = makeMemory({
      error_ledger: [],
      sessions: [],
      pedagogy_config: { domain_context: 'software engineering' },
    })
    const blankDomain = makeMemory({
      error_ledger: [],
      sessions: [],
      pedagogy_config: { domain_context: '   ' },
    })

    const domainRecommendations = buildDailyRecommendations(withDomain)
    const blankRecommendations = buildDailyRecommendations(blankDomain)

    expect(domainRecommendations.some((entry) => entry.kind === 'domain-focus')).toBe(true)
    expect(
      domainRecommendations.find((entry) => entry.kind === 'domain-focus')?.domain,
    ).toBe('software engineering')
    expect(blankRecommendations.some((entry) => entry.kind === 'domain-focus')).toBe(false)
    expect(blankRecommendations).toHaveLength(1)
    expect(blankRecommendations[0]?.kind).toBe('fresh-start')
  })

  it('returns exactly one fresh start when no source has signal', () => {
    const memory = makeMemory({
      error_ledger: [
        error({ id: 'resolved-only', status: 'resolved', occurrences: 9 }),
      ],
      sessions: [],
      pedagogy_config: { domain_context: '' },
    })

    const recommendations = buildDailyRecommendations(memory)

    expect(recommendations).toHaveLength(1)
    expect(recommendations[0]?.kind).toBe('fresh-start')
    expect(recommendations[0]?.key).toBe('fresh-start')
    expect(recommendations[0]?.promptInstruction.trim().length).toBeGreaterThan(0)
    expect(recommendations[0]?.category).toBeNull()
    expect(recommendations[0]?.pattern).toBeNull()
    expect(recommendations[0]?.topic).toBeNull()
    expect(recommendations[0]?.domain).toBeNull()
  })

  it('is deterministic and never mutates the frozen memory', () => {
    const memory = makeMemory({
      error_ledger: [error({ id: 'one', occurrences: 4 })],
      sessions: [session('2026-12-10', ['Ein Thema.'])],
      pedagogy_config: { domain_context: 'software engineering' },
    })
    const before = JSON.stringify(memory)

    const first = buildDailyRecommendations(memory)
    const second = buildDailyRecommendations(memory)

    expect(first).toEqual(second)
    expect(JSON.stringify(memory)).toBe(before)
    expect(Object.isFrozen(memory)).toBe(true)
  })

  it('keeps unique keys and non-empty anchors for every suggestion', () => {
    const memory = makeMemory({
      error_ledger: [
        error({ id: 'one', occurrences: 4 }),
        error({ id: 'two', occurrences: 3, category: 'lexis' }),
      ],
      sessions: [session('2026-12-10', ['Ein Thema.'])],
      pedagogy_config: { domain_context: 'software engineering' },
    })

    const recommendations = buildDailyRecommendations(memory)

    expect(new Set(recommendations.map((entry) => entry.key)).size).toBe(recommendations.length)
    for (const entry of recommendations) {
      expect(entry.promptInstruction.trim().length).toBeGreaterThan(0)
      expect(entry.key.trim().length).toBeGreaterThan(0)
    }
  })
})

describe('pickDailyRecommendation', () => {
  const memory = makeMemory({
    error_ledger: [error({ id: 'one', occurrences: 4 })],
    sessions: [session('2026-12-10', ['Ein Thema.'])],
    pedagogy_config: { domain_context: 'software engineering' },
  })

  it('wraps forward, backward, and exactly at the list length', () => {
    const recommendations = buildDailyRecommendations(memory)
    expect(recommendations).toHaveLength(3)
    expect(pickDailyRecommendation(memory, 0)).toEqual(recommendations[0])
    expect(pickDailyRecommendation(memory, 3)).toEqual(recommendations[0])
    expect(pickDailyRecommendation(memory, -1)).toEqual(recommendations[2])
    expect(pickDailyRecommendation(memory, 4)).toEqual(recommendations[1])
  })

  it('defaults to the first suggestion and tolerates non-finite variants', () => {
    const [first] = buildDailyRecommendations(memory)
    expect(pickDailyRecommendation(memory)).toEqual(first)
    expect(pickDailyRecommendation(memory, Number.NaN)).toEqual(first)
  })
})
