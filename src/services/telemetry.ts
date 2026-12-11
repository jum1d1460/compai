import { compareLedgerEntries } from './promptBuilder'
import type {
  CompAIMemory,
  ErrorCategory,
  ErrorLedgerEntry,
} from '../types/memory'
import type { CorrectionTier } from '../types/llm'

export interface TelemetryTierCount {
  readonly tier: CorrectionTier
  readonly active: number
  readonly resolved: number
  readonly total: number
  readonly share: number
}

export interface MemoryTelemetry {
  readonly recordedCorrections: number
  readonly errorCount: number
  readonly activeErrors: number
  readonly resolvedErrors: number
  readonly tiers: readonly [
    TelemetryTierCount,
    TelemetryTierCount,
    TelemetryTierCount,
  ]
  readonly topPatterns: readonly ErrorLedgerEntry[]
  readonly collocationCount: number
  readonly masteredCollocations: number
}

const ERROR_CATEGORY_TIER: Readonly<Record<ErrorCategory, CorrectionTier>> = Object.freeze({
  grammar: 'grammar',
  orthography: 'grammar',
  lexis: 'domain_precision',
  register: 'naturalness',
  pragmatics: 'naturalness',
  pronunciation: 'naturalness',
})

const TIER_ORDER: readonly CorrectionTier[] = [
  'grammar',
  'naturalness',
  'domain_precision',
]

export function tierForCategory(category: ErrorCategory): CorrectionTier {
  return ERROR_CATEGORY_TIER[category]
}

const emptyTier = (tier: CorrectionTier): TelemetryTierCount => ({
  tier,
  active: 0,
  resolved: 0,
  total: 0,
  share: 0,
})

export function computeTelemetry(memory: CompAIMemory | null): MemoryTelemetry {
  if (memory === null) {
    return {
      recordedCorrections: 0,
      errorCount: 0,
      activeErrors: 0,
      resolvedErrors: 0,
      tiers: [emptyTier('grammar'), emptyTier('naturalness'), emptyTier('domain_precision')],
      topPatterns: [],
      collocationCount: 0,
      masteredCollocations: 0,
    }
  }

  const counts = new Map<CorrectionTier, { active: number; resolved: number }>()
  for (const tier of TIER_ORDER) counts.set(tier, { active: 0, resolved: 0 })

  let recordedCorrections = 0
  let activeErrors = 0
  let resolvedErrors = 0
  for (const entry of memory.error_ledger) {
    recordedCorrections += entry.occurrences
    if (entry.status === 'active') activeErrors += 1
    else resolvedErrors += 1
    const row = counts.get(tierForCategory(entry.category))
    if (row === undefined) continue
    if (entry.status === 'active') row.active += 1
    else row.resolved += 1
  }

  const errorCount = memory.error_ledger.length
  const tiers = TIER_ORDER.map((tier): TelemetryTierCount => {
    const row = counts.get(tier) ?? { active: 0, resolved: 0 }
    const total = row.active + row.resolved
    return {
      tier,
      active: row.active,
      resolved: row.resolved,
      total,
      share: errorCount === 0 ? 0 : total / errorCount,
    }
  }) as [TelemetryTierCount, TelemetryTierCount, TelemetryTierCount]

  const topPatterns = memory.error_ledger
    .filter((entry) => entry.status === 'active')
    .slice()
    .sort(compareLedgerEntries)
    .slice(0, 3)

  return {
    recordedCorrections,
    errorCount,
    activeErrors,
    resolvedErrors,
    tiers,
    topPatterns,
    collocationCount: memory.collocations.length,
    masteredCollocations: memory.collocations.filter((entry) => entry.status === 'mastered')
      .length,
  }
}
