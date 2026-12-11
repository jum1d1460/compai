import { describe, expect, it } from 'vitest'
import {
  ankiFileName,
  buildAnkiCards,
  buildAnkiExport,
  resolveAnkiLabels,
  serializeAnkiCards,
  type AnkiLabels,
} from '../services/ankiExporter'
import type { CompAIMemory } from '../types/memory'
import { makeMemory } from './fixtures/memoryFixture'

const labels: AnkiLabels = {
  tier: {
    grammar: 'Grammar',
    naturalness: 'Naturalness',
    domain_precision: 'Domain precision',
  },
  collocationStatus: { learning: 'Learning', mastered: 'Mastered' },
  formatOccurrences: (value) => `${value}x`,
}
const dictionaries = { es: labels, en: labels }

function memory(overrides: Partial<CompAIMemory> = {}): CompAIMemory {
  return makeMemory({
    error_ledger: [
      {
        id: 'active-1',
        category: 'grammar',
        pattern: 'Der Hund',
        correction: 'Den Hund',
        occurrences: 3,
        status: 'active',
        last_seen: '2026-12-01',
      },
      {
        id: 'active-2',
        category: 'lexis',
        pattern: 'make a photo',
        correction: 'take a photo',
        occurrences: 2,
        status: 'active',
        last_seen: '2026-11-20',
      },
      {
        id: 'resolved-1',
        category: 'orthography',
        pattern: 'teh',
        correction: 'the',
        occurrences: 4,
        status: 'resolved',
        last_seen: '2026-11-01',
      },
    ],
    collocations: [
      { id: 'c1', expression: 'ins Kino gehen', meaning: 'ir al cine', status: 'learning' },
      { id: 'c2', expression: 'auf jeden Fall', meaning: 'en cualquier caso', status: 'mastered' },
    ],
    ...overrides,
  })
}

describe('resolveAnkiLabels', () => {
  it('uses the native dictionary for es/en primary subtags', () => {
    expect(resolveAnkiLabels('ES', 'en', dictionaries)).toBe(dictionaries.es)
    expect(resolveAnkiLabels('en-US', 'es', dictionaries)).toBe(dictionaries.en)
  })

  it('falls back to uiLocale for other or null native codes', () => {
    expect(resolveAnkiLabels('fr-FR', 'en', dictionaries)).toBe(dictionaries.en)
    expect(resolveAnkiLabels(null, 'es', dictionaries)).toBe(dictionaries.es)
  })
})

describe('buildAnkiCards', () => {
  it('exports only active errors for active_errors', () => {
    const cards = buildAnkiCards(memory(), 'active_errors', labels)
    expect(cards).toHaveLength(2)
    expect(cards[0]).toEqual({
      front: 'Der Hund',
      back: 'Den Hund\nGrammar · 3x',
      tags: 'de-DE grammar',
    })
  })

  it('exports all collocations for collocations', () => {
    const cards = buildAnkiCards(memory(), 'collocations', labels)
    expect(cards).toHaveLength(2)
    expect(cards[0]?.front).toBe('ins Kino gehen')
    expect(cards[0]?.back).toBe('ir al cine\nLearning')
    expect(cards[0]?.tags).toBe('de-DE collocation')
  })

  it('exports active errors then collocations for both', () => {
    const cards = buildAnkiCards(memory(), 'both', labels)
    expect(cards.map((card) => card.front)).toEqual([
      'Der Hund',
      'make a photo',
      'ins Kino gehen',
      'auf jeden Fall',
    ])
  })

  it('skips blank cards', () => {
    const cards = buildAnkiCards(
      memory({
        error_ledger: [
          {
            id: 'blank',
            category: 'grammar',
            pattern: '   ',
            correction: 'x',
            occurrences: 1,
            status: 'active',
            last_seen: '2026-12-01',
          },
        ],
      }),
      'active_errors',
      labels,
    )
    expect(cards).toEqual([])
  })
})

describe('serializeAnkiCards / buildAnkiExport', () => {
  it('quotes commas, quotes, and line breaks for CSV', () => {
    const content = serializeAnkiCards(
      [
        {
          front: 'She said "hello", then left',
          back: 'She said "hello" and left.\nUse the past simple.',
          tags: 'en-US grammar',
        },
      ],
      'csv',
    )
    expect(content).toBe(
      '"She said ""hello"", then left","She said ""hello"" and left.\nUse the past simple.",en-US grammar',
    )
  })

  it('quotes tabs and line breaks for TSV', () => {
    const content = serializeAnkiCards(
      [{ front: 'a\tb', back: 'line1\nline2', tags: 'zh-CN domain_precision' }],
      'tsv',
    )
    expect(content).toBe('"a\tb"\t"line1\nline2"\tzh-CN domain_precision')
  })

  it('preserves CJK text exactly', () => {
    const exportResult = buildAnkiExport(
      memory({
        language_config: {
          ...memory().language_config,
          target_language: { code: 'zh-CN', label: 'Chinese', direction: 'ltr' },
        },
        error_ledger: [
          {
            id: 'cjk',
            category: 'lexis',
            pattern: '我喜欢，学习中文',
            correction: '我喜欢学习中文',
            occurrences: 2,
            status: 'active',
            last_seen: '2026-12-01',
          },
        ],
      }),
      { scope: 'active_errors', format: 'csv', labels },
    )
    expect(exportResult.content).toContain('我喜欢，学习中文')
    expect(exportResult.content).toContain('zh-CN domain_precision')
    expect(exportResult.mimeType).toBe('text/csv;charset=utf-8')
  })

  it('returns empty content and zero cards for an empty scope', () => {
    const exportResult = buildAnkiExport(
      memory({ error_ledger: [], collocations: [] }),
      { scope: 'both', format: 'tsv', labels },
    )
    expect(exportResult.content).toBe('')
    expect(exportResult.cardCount).toBe(0)
  })
})

describe('ankiFileName', () => {
  it('builds deterministic names', () => {
    expect(ankiFileName('zh-CN', 'both', 'csv')).toBe('compai_anki_zh-CN_both.csv')
    expect(ankiFileName('de-DE', 'active_errors', 'tsv')).toBe(
      'compai_anki_de-DE_active-errors.tsv',
    )
  })

  it('rejects an invalid language code with the existing TypeError', () => {
    expect(() => ankiFileName('pt BR', 'both', 'csv')).toThrow(TypeError)
  })
})
