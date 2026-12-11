import { assertLanguageCode } from '../config/languagePresets'
import { formatNumber } from './formatters'
import { tierForCategory } from './telemetry'
import type {
  CollocationStatus,
  CompAIMemory,
  UILocale,
} from '../types/memory'
import type { CorrectionTier } from '../types/llm'

export type AnkiExportScope = 'active_errors' | 'collocations' | 'both'
export type AnkiExportFormat = 'csv' | 'tsv'

export interface AnkiLabels {
  readonly tier: Readonly<Record<CorrectionTier, string>>
  readonly collocationStatus: Readonly<Record<CollocationStatus, string>>
  readonly formatOccurrences: (value: number) => string
}

export interface AnkiLabelDictionaries {
  readonly es: AnkiLabels
  readonly en: AnkiLabels
}

export interface AnkiCard {
  readonly front: string
  readonly back: string
  readonly tags: string
}

export interface AnkiExportOptions {
  readonly scope: AnkiExportScope
  readonly format: AnkiExportFormat
  readonly labels: AnkiLabels
}

export interface AnkiExport {
  readonly content: string
  readonly fileName: string
  readonly cardCount: number
  readonly mimeType:
    | 'text/csv;charset=utf-8'
    | 'text/tab-separated-values;charset=utf-8'
}

export function resolveAnkiLabels(
  nativeLanguageCode: string | null,
  uiLocale: UILocale,
  dictionaries: AnkiLabelDictionaries,
): AnkiLabels {
  const primary =
    typeof nativeLanguageCode === 'string'
      ? nativeLanguageCode.trim().toLowerCase().split('-')[0]
      : null
  if (primary === 'es') return dictionaries.es
  if (primary === 'en') return dictionaries.en
  return uiLocale === 'es' ? dictionaries.es : dictionaries.en
}

function normalizeTag(value: string): string {
  return value.trim().replace(/[\s,]+/g, '_')
}

export function buildAnkiCards(
  memory: CompAIMemory,
  scope: AnkiExportScope,
  labels: AnkiLabels,
): readonly AnkiCard[] {
  const cards: AnkiCard[] = []
  const targetCode = memory.language_config.target_language.code

  if (scope === 'active_errors' || scope === 'both') {
    for (const entry of memory.error_ledger) {
      if (entry.status !== 'active') continue
      const tier = tierForCategory(entry.category)
      const front = entry.pattern.trim()
      const back = `${entry.correction.trim()}\n${labels.tier[tier]} · ${labels.formatOccurrences(entry.occurrences)}`
      if (front === '' || back.trim() === '') continue
      cards.push({
        front,
        back,
        tags: `${normalizeTag(targetCode)} ${tier}`,
      })
    }
  }

  if (scope === 'collocations' || scope === 'both') {
    for (const entry of memory.collocations) {
      const front = entry.expression.trim()
      const back = `${entry.meaning.trim()}\n${labels.collocationStatus[entry.status]}`
      if (front === '' || back.trim() === '') continue
      cards.push({
        front,
        back,
        tags: `${normalizeTag(targetCode)} collocation`,
      })
    }
  }

  return cards
}

function escapeField(value: string, delimiter: ',' | '\t'): string {
  if (
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes('\r') ||
    value.includes('\n')
  ) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

export function serializeAnkiCards(
  cards: readonly AnkiCard[],
  format: AnkiExportFormat,
): string {
  const delimiter = format === 'csv' ? ',' : '\t'
  return cards
    .map((card) =>
      [card.front, card.back, card.tags]
        .map((value) => escapeField(value, delimiter))
        .join(delimiter),
    )
    .join('\n')
}

function scopeSegment(scope: AnkiExportScope): string {
  if (scope === 'active_errors') return 'active-errors'
  if (scope === 'collocations') return 'collocations'
  return 'both'
}

export function ankiFileName(
  langCode: string,
  scope: AnkiExportScope,
  format: AnkiExportFormat,
): string {
  assertLanguageCode(langCode)
  return `compai_anki_${langCode}_${scopeSegment(scope)}.${format}`
}

export function buildAnkiExport(
  memory: CompAIMemory,
  options: AnkiExportOptions,
): AnkiExport {
  const cards = buildAnkiCards(memory, options.scope, options.labels)
  return {
    content: serializeAnkiCards(cards, options.format),
    fileName: ankiFileName(
      memory.language_config.target_language.code,
      options.scope,
      options.format,
    ),
    cardCount: cards.length,
    mimeType:
      options.format === 'csv'
        ? 'text/csv;charset=utf-8'
        : 'text/tab-separated-values;charset=utf-8',
  }
}

export function buildOccurrenceFormatter(locale: UILocale): (value: number) => string {
  return (value: number): string => formatNumber(value, locale) ?? String(value)
}
