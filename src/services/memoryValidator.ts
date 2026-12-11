import { createDefaultMemory } from '../config/defaultMemory'
import { resolvePreset } from '../config/languagePresets'
import { parseSessionDate } from './sessionCalendar'
import {
  ERROR_CATEGORIES,
  SCHEMA_VERSION,
  type CEFRLevel,
  type CollocationEntry,
  type CompAIMemory,
  type Diagnostic,
  type ErrorLedgerEntry,
  type FocusArea,
  type LanguageRef,
  type LearnerProfile,
  type LoadContext,
  type LoadResult,
  type PedagogyConfig,
  type Register,
  type SessionTurn,
  type Strictness,
  type StudySession,
} from '../types/memory'
import type { Correction } from '../types/llm'

export interface ParseResult {
  readonly value: unknown
  readonly diagnostics: readonly Diagnostic[]
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseMemoryJson(raw: string | null): ParseResult {
  if (raw === null || raw.trim() === '') {
    return { value: null, diagnostics: [{ code: 'empty_file' }] }
  }

  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw

  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return { value: null, diagnostics: [{ code: 'invalid_json' }] }
  }

  if (!isPlainObject(value)) {
    return { value, diagnostics: [{ code: 'invalid_shape' }] }
  }

  return { value, diagnostics: [] }
}

function factoryRecord(ctx: LoadContext, diagnostics: readonly Diagnostic[]): LoadResult {
  const { memory } = createDefaultMemory(ctx.activeTargetLanguage, {
    uiLocale: ctx.uiLocale,
    nativeLanguage: ctx.nativeLanguage,
  })
  return { memory, origin: 'factory', diagnostics }
}

export function normalizeMemory(value: unknown, ctx: LoadContext): LoadResult {
  const diagnostics: Diagnostic[] = []

  if (!isPlainObject(value)) {
    return factoryRecord(ctx, [{ code: 'invalid_shape' }])
  }

  const version = value.schema_version

  if (version === undefined || version === null || version === 0) {
    diagnostics.push({ code: 'repaired_field', field_path: 'schema_version' })
    return { memory: buildMemory(value, ctx, diagnostics), origin: 'stored', diagnostics }
  }

  if (typeof version !== 'number' || !Number.isInteger(version) || version < 0) {
    return factoryRecord(ctx, [{ code: 'invalid_version', field_path: 'schema_version' }])
  }

  if (version > SCHEMA_VERSION) {
    return factoryRecord(ctx, [{ code: 'unsupported_future_version', field_path: 'schema_version' }])
  }

  if (version !== SCHEMA_VERSION) {
    return factoryRecord(ctx, [{ code: 'invalid_version', field_path: 'schema_version' }])
  }

  const config = objectOrNull(value.language_config)
  const target = config === null ? null : objectOrNull(config.target_language)
  if (target !== null && typeof target.code === 'string' && target.code !== ctx.activeTargetLanguage) {
    return factoryRecord(ctx, [
      { code: 'language_mismatch', field_path: 'language_config.target_language.code' },
    ])
  }

  return { memory: buildMemory(value, ctx, diagnostics), origin: 'stored', diagnostics }
}

function buildMemory(value: AnyObject, ctx: LoadContext, diagnostics: Diagnostic[]): CompAIMemory {
  const preset = resolvePreset(ctx.activeTargetLanguage)
  const language = repairLanguageConfig(value.language_config, ctx, preset.label, diagnostics)
  const pedagogy = repairPedagogy(value.pedagogy_config, preset, diagnostics)
  const profile = repairProfile(value.learner_profile, preset, diagnostics)

  if (language.nativeLanguage.code === language.targetLanguage.code) {
    diagnostics.push({ code: 'same_language_pair', field_path: 'language_config' })
  }

  return {
    schema_version: SCHEMA_VERSION,
    language_config: {
      ui_locale: language.uiLocale,
      native_language: language.nativeLanguage,
      target_language: language.targetLanguage,
    },
    pedagogy_config: pedagogy,
    learner_profile: profile,
    error_ledger: triageLedger(value.error_ledger, diagnostics),
    collocations: triageCollocations(value.collocations, diagnostics),
    sessions: triageSessions(value.sessions, diagnostics),
  }
}

const ERROR_STATUSES = ['active', 'resolved'] as const
const COLLOCATION_STATUSES = ['learning', 'mastered'] as const

function triageLedger(raw: unknown, diagnostics: Diagnostic[]): readonly ErrorLedgerEntry[] {
  if (!Array.isArray(raw)) {
    diagnostics.push({ code: 'dropped_entries', field_path: 'error_ledger' })
    return []
  }
  const seen = new Set<string>()
  const kept: ErrorLedgerEntry[] = []
  let dropped = false
  for (const item of raw) {
    const entry = objectOrNull(item)
    if (entry === null) {
      dropped = true
      continue
    }
    const valid =
      nonEmptyString(entry.id) &&
      oneOf(ERROR_CATEGORIES, entry.category) &&
      nonEmptyString(entry.pattern) &&
      nonEmptyString(entry.correction) &&
      typeof entry.occurrences === 'number' &&
      Number.isInteger(entry.occurrences) &&
      entry.occurrences >= 1 &&
      oneOf(ERROR_STATUSES, entry.status) &&
      nonEmptyString(entry.last_seen)
    if (!valid || seen.has(entry.id as string)) {
      dropped = true
      continue
    }
    seen.add(entry.id as string)
    kept.push({
      id: entry.id as string,
      category: entry.category as ErrorLedgerEntry['category'],
      pattern: entry.pattern as string,
      correction: entry.correction as string,
      occurrences: entry.occurrences as number,
      status: entry.status as ErrorLedgerEntry['status'],
      last_seen: entry.last_seen as string,
    })
  }
  if (dropped) diagnostics.push({ code: 'dropped_entries', field_path: 'error_ledger' })
  return kept
}

function triageCollocations(raw: unknown, diagnostics: Diagnostic[]): readonly CollocationEntry[] {
  if (!Array.isArray(raw)) {
    diagnostics.push({ code: 'dropped_entries', field_path: 'collocations' })
    return []
  }
  const seen = new Set<string>()
  const kept: CollocationEntry[] = []
  let dropped = false
  for (const item of raw) {
    const entry = objectOrNull(item)
    if (entry === null) {
      dropped = true
      continue
    }
    const valid =
      nonEmptyString(entry.id) &&
      nonEmptyString(entry.expression) &&
      nonEmptyString(entry.meaning) &&
      oneOf(COLLOCATION_STATUSES, entry.status)
    if (!valid || seen.has(entry.id as string)) {
      dropped = true
      continue
    }
    seen.add(entry.id as string)
    kept.push({
      id: entry.id as string,
      expression: entry.expression as string,
      meaning: entry.meaning as string,
      status: entry.status as CollocationEntry['status'],
    })
  }
  if (dropped) diagnostics.push({ code: 'dropped_entries', field_path: 'collocations' })
  return kept
}

function triageSessions(raw: unknown, diagnostics: Diagnostic[]): readonly StudySession[] {
  if (raw === undefined || raw === null) {
    diagnostics.push(repaired('sessions'))
    return []
  }
  if (!Array.isArray(raw)) {
    diagnostics.push({ code: 'dropped_entries', field_path: 'sessions' })
    return []
  }

  const seenIds = new Set<string>()
  const seenDates = new Set<string>()
  const kept: StudySession[] = []
  let dropped = false

  for (const item of raw) {
    const session = objectOrNull(item)
    if (session === null) {
      dropped = true
      continue
    }
    const id = session.id
    const date = session.date
    const rawTurns = session.turns
    if (
      !nonEmptyString(id) ||
      !nonEmptyString(date) ||
      parseSessionDate(date) === null ||
      !Array.isArray(rawTurns) ||
      seenIds.has(id) ||
      seenDates.has(date)
    ) {
      dropped = true
      continue
    }

    const turns = triageTurns(rawTurns)
    if (turns.dropped) dropped = true
    seenIds.add(id)
    seenDates.add(date)
    kept.push({ id, date, turns: turns.turns })
  }

  if (dropped) diagnostics.push({ code: 'dropped_entries', field_path: 'sessions' })
  return kept
}

function triageTurns(raw: readonly unknown[]): {
  readonly turns: readonly SessionTurn[]
  readonly dropped: boolean
} {
  const seen = new Set<string>()
  const kept: SessionTurn[] = []
  let dropped = false

  for (const item of raw) {
    const turn = objectOrNull(item)
    if (turn === null) {
      dropped = true
      continue
    }
    const id = turn.id
    const role = turn.role
    const content = turn.content
    if (
      !nonEmptyString(id) ||
      !oneOf(SESSION_ROLES, role) ||
      !nonEmptyString(content) ||
      seen.has(id)
    ) {
      dropped = true
      continue
    }

    seen.add(id)
    if (role === 'learner') {
      kept.push({ id, role, content })
      continue
    }

    if (turn.corrections === undefined) {
      kept.push({ id, role, content })
      continue
    }
    if (!Array.isArray(turn.corrections)) {
      dropped = true
      kept.push({ id, role, content })
      continue
    }

    const corrections = triageCorrections(turn.corrections)
    if (corrections.dropped) dropped = true
    kept.push({ id, role, content, corrections: corrections.corrections })
  }

  return { turns: kept, dropped }
}

function triageCorrections(raw: readonly unknown[]): {
  readonly corrections: readonly Correction[]
  readonly dropped: boolean
} {
  const kept: Correction[] = []
  let dropped = false

  for (const item of raw) {
    const correction = objectOrNull(item)
    if (correction === null) {
      dropped = true
      continue
    }
    const original = correction.original
    const corrected = correction.corrected
    const tier = correction.tier
    const explanation = correction.explanation
    const explanationLocale = correction.explanation_locale
    if (
      !nonEmptyString(original) ||
      !nonEmptyString(corrected) ||
      !oneOf(CORRECTION_TIERS, tier) ||
      !nonEmptyString(explanation) ||
      (explanationLocale !== undefined && !nonEmptyString(explanationLocale))
    ) {
      dropped = true
      continue
    }

    kept.push(
      explanationLocale === undefined
        ? { original, corrected, tier, explanation }
        : { original, corrected, tier, explanation, explanation_locale: explanationLocale },
    )
  }

  return { corrections: kept, dropped }
}

const DIRECTIONS = ['ltr', 'rtl'] as const
const REGISTERS = ['casual', 'neutral', 'formal'] as const
const STRICTNESS = ['lenient', 'balanced', 'strict'] as const
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
const SESSION_ROLES = ['learner', 'compa'] as const
const CORRECTION_TIERS = ['grammar', 'naturalness', 'domain_precision'] as const
const FOCUS_AREAS = [
  'pronunciation',
  'grammar',
  'vocabulary',
  'fluency',
  'register_formality',
  'writing',
] as const

type AnyObject = Record<string, unknown>

function objectOrNull(value: unknown): AnyObject | null {
  return isPlainObject(value) ? value : null
}

function repaired(fieldPath: string): Diagnostic {
  return { code: 'repaired_field', field_path: fieldPath }
}

function oneOf<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (values as readonly string[]).includes(value)
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

function repairLanguageConfig(
  raw: unknown,
  ctx: LoadContext,
  presetLabel: string,
  diagnostics: Diagnostic[],
): { uiLocale: 'es' | 'en'; nativeLanguage: LanguageRef; targetLanguage: LanguageRef } {
  const config = objectOrNull(raw)
  const fallbackNative: LanguageRef = { ...ctx.nativeLanguage }
  const fallbackTarget: LanguageRef = {
    code: ctx.activeTargetLanguage,
    label: presetLabel,
    direction: ctx.direction,
  }

  if (config === null) {
    diagnostics.push(
      repaired('language_config.ui_locale'),
      repaired('language_config.native_language'),
      repaired('language_config.target_language'),
    )
    return { uiLocale: ctx.uiLocale, nativeLanguage: fallbackNative, targetLanguage: fallbackTarget }
  }

  let uiLocale = ctx.uiLocale
  if (!oneOf(['es', 'en'], config.ui_locale)) {
    diagnostics.push(repaired('language_config.ui_locale'), { code: 'ui_locale_fallback' })
  } else {
    uiLocale = config.ui_locale
  }

  const repairRef = (rawRef: unknown, path: string, fallback: LanguageRef, defaultDirection: 'ltr' | 'rtl'): LanguageRef => {
    const ref = objectOrNull(rawRef)
    if (ref === null) {
      diagnostics.push(repaired(path))
      return { ...fallback }
    }
    const code = nonEmptyString(ref.code) ? ref.code : fallback.code
    if (code !== ref.code) diagnostics.push(repaired(`${path}.code`))
    const label = nonEmptyString(ref.label) ? ref.label : fallback.label
    if (label !== ref.label) diagnostics.push(repaired(`${path}.label`))
    const direction = oneOf(DIRECTIONS, ref.direction) ? ref.direction : defaultDirection
    if (direction !== ref.direction) diagnostics.push(repaired(`${path}.direction`))
    return { code, label, direction }
  }

  return {
    uiLocale,
    nativeLanguage: repairRef(config.native_language, 'language_config.native_language', fallbackNative, 'ltr'),
    targetLanguage: repairRef(config.target_language, 'language_config.target_language', fallbackTarget, ctx.direction),
  }
}

function repairPedagogy(
  raw: unknown,
  preset: { register: Register; strictness: Strictness },
  diagnostics: Diagnostic[],
): PedagogyConfig {
  const config = objectOrNull(raw)
  const register = config !== null && oneOf(REGISTERS, config.register) ? config.register : preset.register
  if (config === null || register !== config.register) {
    diagnostics.push(repaired('pedagogy_config.register'))
  }
  const domainContext = config !== null && typeof config.domain_context === 'string' ? config.domain_context : ''
  if (config === null || domainContext !== config.domain_context) {
    diagnostics.push(repaired('pedagogy_config.domain_context'))
  }
  const strictness = config !== null && oneOf(STRICTNESS, config.strictness) ? config.strictness : preset.strictness
  if (config === null || strictness !== config.strictness) {
    diagnostics.push(repaired('pedagogy_config.strictness'))
  }
  return { register, domain_context: domainContext, strictness }
}

function repairProfile(
  raw: unknown,
  preset: { currentLevel: CEFRLevel; targetLevel: CEFRLevel; focusAreas: readonly FocusArea[] },
  diagnostics: Diagnostic[],
): LearnerProfile {
  const profile = objectOrNull(raw)
  const currentLevel = profile !== null && oneOf(LEVELS, profile.current_level) ? profile.current_level : preset.currentLevel
  if (profile === null || currentLevel !== profile.current_level) {
    diagnostics.push(repaired('learner_profile.current_level'))
  }
  const targetLevel = profile !== null && oneOf(LEVELS, profile.target_level) ? profile.target_level : preset.targetLevel
  if (profile === null || targetLevel !== profile.target_level) {
    diagnostics.push(repaired('learner_profile.target_level'))
  }
  const rawFocus = profile !== null && Array.isArray(profile.focus_areas) ? profile.focus_areas : null
  const focusAreas = rawFocus === null ? [...preset.focusAreas] : rawFocus.filter((area): area is FocusArea => oneOf(FOCUS_AREAS, area))
  if (rawFocus === null || focusAreas.length !== rawFocus.length) {
    diagnostics.push(repaired('learner_profile.focus_areas'))
  }
  return { current_level: currentLevel, target_level: targetLevel, focus_areas: focusAreas }
}

function undeterminedRecord(ctx: LoadContext): CompAIMemory {
  const { memory } = createDefaultMemory('und', {
    uiLocale: ctx.uiLocale,
    nativeLanguage: ctx.nativeLanguage,
  })
  return {
    ...memory,
    language_config: {
      ...memory.language_config,
      target_language: { code: 'und', label: 'Undetermined', direction: ctx.direction },
    },
  }
}

export function loadMemory(raw: string | null, ctx: LoadContext): LoadResult {
  if (typeof ctx.activeTargetLanguage !== 'string' || ctx.activeTargetLanguage.length === 0) {
    return {
      memory: undeterminedRecord(ctx),
      origin: 'factory',
      diagnostics: [
        { code: 'invalid_target_language_code', field_path: 'target_language.code' },
      ],
    }
  }

  const parsed = parseMemoryJson(raw)
  if (parsed.diagnostics.length > 0) {
    const { memory } = createDefaultMemory(ctx.activeTargetLanguage, {
      uiLocale: ctx.uiLocale,
      nativeLanguage: ctx.nativeLanguage,
    })
    return { memory, origin: 'factory', diagnostics: parsed.diagnostics }
  }

  return normalizeMemory(parsed.value, ctx)
}
