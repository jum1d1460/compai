import { create } from 'zustand'
import type { StoreApi, UseBoundStore } from 'zustand'
import { createDefaultMemory, DEFAULT_NATIVE_LANGUAGE } from '../config/defaultMemory'
import { resolvePreset } from '../config/languagePresets'
import { loadMemory } from '../services/memoryValidator'
import { parseSessionDate } from '../services/sessionCalendar'
import { FALLBACK_LOCALE } from '../services/uiLocale'
import { findOrCreateMemoryFile, saveMemoryFile } from '../services/googleDrive'
import { createLocalStorageCache, type MemoryCachePort } from './memoryCache'
import type {
  CEFRLevel,
  CollocationEntry,
  CompAIMemory,
  Diagnostic,
  ErrorCategory,
  ErrorLedgerEntry,
  ErrorStatus,
  LanguageRef,
  LoadContext,
  LoadResult,
  MemoryOrigin,
  Register,
  SessionTurn,
  SessionTurnInput,
  Strictness,
  StudySession,
} from '../types/memory'
import type {
  CollocationSuggestion,
  MemoryUpdates,
  NewErrorSuggestion,
} from '../types/llm'
import type {
  DriveErrorI18nKey,
  DriveMemoryFile,
  DriveMemoryOptions,
  DriveResult,
  MemoryFactory,
  SaveMemoryResult,
} from '../types/drive'

export type SyncStatus = 'idle' | 'syncing' | 'saved' | 'error' | 'offline'
export type DriveNoticeKey = 'drive.notices.localMode' | 'drive.notices.cacheFallback'

export interface DriveSession {
  readonly accessToken: string
}

export interface PedagogyConfigPatch {
  readonly register?: Register
  readonly domain_context?: string
  readonly strictness?: Strictness
  readonly current_level?: CEFRLevel
  readonly target_level?: CEFRLevel
}

export interface MemoryStoreState {
  readonly memory: CompAIMemory | null
  readonly origin: MemoryOrigin | null
  readonly activeTargetLang: string | null
  readonly driveFileId: string | null
  readonly driveSession: DriveSession | null
  readonly syncStatus: SyncStatus
  readonly lastSyncedAt: string | null
  readonly errorKey: DriveErrorI18nKey | null
  readonly noticeKey: DriveNoticeKey | null
  readonly diagnostics: readonly Diagnostic[]
  readonly activeRequestId: number
  readonly isDirty: boolean
}

export interface MemoryDrivePort {
  findOrCreateMemoryFile(
    token: string,
    langCode: string,
    options?: DriveMemoryOptions,
  ): Promise<DriveResult<DriveMemoryFile>>
  saveMemoryFile(
    token: string,
    fileId: string,
    memory: CompAIMemory,
  ): Promise<DriveResult<SaveMemoryResult>>
}

export interface MemoryStoreDeps {
  readonly drive: MemoryDrivePort
  readonly createMemory?: MemoryFactory
  readonly now?: () => string
  readonly debounceMs?: number
  readonly cache?: MemoryCachePort
  readonly onLanguageLoaded?: (langCode: string) => void
}

export interface MemoryStoreActions {
  loadLanguageMemory(
    langCode: string,
    options?: { readonly force?: boolean },
  ): Promise<void>
  applyTurnUpdates(updates: MemoryUpdates): void
  appendSessionTurns(date: string, turns: readonly SessionTurnInput[]): void
  updatePedagogyConfig(patch: PedagogyConfigPatch): Promise<void>
  setErrorStatus(id: string, status: ErrorStatus): void
  removeError(id: string): void
  replaceMemory(memory: CompAIMemory): Promise<void>
  flushPendingSync(): Promise<void>
  retrySync(): Promise<void>
  connectDrive(session: DriveSession): Promise<void>
  disconnectDrive(): void
  reset(): void
}

export type MemoryStore = MemoryStoreState & MemoryStoreActions

interface PendingSnapshot {
  readonly language: string
  readonly fileId: string | null
  readonly memory: CompAIMemory
}

export const DEFAULT_DEBOUNCE_MS = 1_500

function createSessionId(): string {
  const cryptoApi = globalThis.crypto as { randomUUID?: () => string } | undefined
  if (typeof cryptoApi?.randomUUID === 'function') return `ses_${cryptoApi.randomUUID()}`
  return `ses_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`
}

function isStorableTurn(turn: SessionTurnInput): boolean {
  return (
    typeof turn.id === 'string' &&
    turn.id.trim() !== '' &&
    (turn.role === 'learner' || turn.role === 'compa') &&
    typeof turn.content === 'string' &&
    turn.content.trim() !== ''
  )
}

function toStoredTurn(turn: SessionTurnInput): SessionTurn {
  if (turn.role === 'learner' || turn.corrections === undefined) {
    return { id: turn.id, role: turn.role, content: turn.content }
  }
  return { id: turn.id, role: turn.role, content: turn.content, corrections: turn.corrections }
}

const REGISTERS: readonly Register[] = ['casual', 'neutral', 'formal']
const STRICTNESS: readonly Strictness[] = ['lenient', 'balanced', 'strict']
const LEVELS: readonly CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
const PATCH_KEYS = [
  'register',
  'domain_context',
  'strictness',
  'current_level',
  'target_level',
] as const

const normalize = (value: string): string => value.trim().toLowerCase()

const initialState: MemoryStoreState = {
  memory: null,
  origin: null,
  activeTargetLang: null,
  driveFileId: null,
  driveSession: null,
  syncStatus: 'idle',
  lastSyncedAt: null,
  errorKey: null,
  noticeKey: null,
  diagnostics: [],
  activeRequestId: 0,
  isDirty: false,
}

function laterOf(current: string | null, candidate: string): string {
  if (current === null) return candidate
  return candidate > current ? candidate : current
}

function slug(value: string): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40)
  return cleaned === '' ? 'entry' : cleaned
}

function uniqueId(prefix: string, key: string, taken: Set<string>): string {
  const base = `${prefix}_${slug(key)}`
  if (!taken.has(base)) {
    taken.add(base)
    return base
  }
  let suffix = 2
  while (taken.has(`${base}_${suffix}`)) suffix += 1
  const id = `${base}_${suffix}`
  taken.add(id)
  return id
}

interface ErrorGroup {
  readonly category: ErrorCategory
  readonly pattern: string
  count: number
  correction: string
}

function groupErrors(suggestions: readonly NewErrorSuggestion[]): Map<string, ErrorGroup> {
  const groups = new Map<string, ErrorGroup>()
  for (const suggestion of suggestions) {
    const normalized = normalize(suggestion.pattern)
    if (normalized === '') continue
    const key = `${suggestion.category}\u0000${normalized}`
    const correction = typeof suggestion.correction === 'string' ? suggestion.correction.trim() : ''
    const existing = groups.get(key)
    if (existing === undefined) {
      groups.set(key, {
        category: suggestion.category,
        pattern: suggestion.pattern.trim(),
        count: 1,
        correction,
      })
    } else {
      existing.count += 1
      if (correction !== '') existing.correction = correction
    }
  }
  return groups
}

function mergeLedger(
  entries: readonly ErrorLedgerEntry[],
  suggestions: readonly NewErrorSuggestion[],
  today: string,
): readonly ErrorLedgerEntry[] {
  const groups = groupErrors(suggestions)
  if (groups.size === 0) return entries

  const next = [...entries]
  const taken = new Set(entries.map((entry) => entry.id))

  for (const key of [...groups.keys()].sort()) {
    const group = groups.get(key)
    if (group === undefined) continue
    const normalizedPattern = key.split('\u0000')[1] ?? ''
    const index = next.findIndex(
      (entry) => entry.category === group.category && normalize(entry.pattern) === normalizedPattern,
    )

    if (index >= 0) {
      const entry = next[index]
      if (entry === undefined) continue
      next[index] = {
        ...entry,
        occurrences: entry.occurrences + group.count,
        last_seen: today,
        status: 'active',
        correction: group.correction === '' ? entry.correction : group.correction,
      }
      continue
    }

    next.push({
      id: uniqueId('err', `${group.category}_${normalizedPattern}`, taken),
      category: group.category,
      pattern: group.pattern,
      correction: group.correction,
      occurrences: group.count,
      status: 'active',
      last_seen: today,
    })
  }

  return next
}

interface CollocationGroup {
  readonly expression: string
  readonly meaning: string
}

function groupCollocations(
  suggestions: readonly CollocationSuggestion[],
): Map<string, CollocationGroup> {
  const groups = new Map<string, CollocationGroup>()
  for (const suggestion of suggestions) {
    const normalized = normalize(suggestion.expression)
    const meaning = typeof suggestion.meaning === 'string' ? suggestion.meaning.trim() : ''
    if (normalized === '' || meaning === '') continue
    if (!groups.has(normalized)) {
      groups.set(normalized, { expression: suggestion.expression.trim(), meaning })
    }
  }
  return groups
}

function mergeCollocations(
  entries: readonly CollocationEntry[],
  suggestions: readonly CollocationSuggestion[],
): readonly CollocationEntry[] {
  const groups = groupCollocations(suggestions)
  if (groups.size === 0) return entries

  const next = [...entries]
  const taken = new Set(entries.map((entry) => entry.id))

  for (const key of [...groups.keys()].sort()) {
    const group = groups.get(key)
    if (group === undefined) continue
    const exists = next.some((entry) => normalize(entry.expression) === key)
    if (exists) continue

    next.push({
      id: uniqueId('col', key, taken),
      expression: group.expression,
      meaning: group.meaning,
      status: 'learning',
    })
  }

  return next
}

function mergeMemory(
  memory: CompAIMemory,
  updates: MemoryUpdates,
  today: string,
): CompAIMemory {
  const errorLedger = mergeLedger(
    memory.error_ledger,
    Array.isArray(updates.new_errors) ? updates.new_errors : [],
    today,
  )
  const collocations = mergeCollocations(
    memory.collocations,
    Array.isArray(updates.suggested_collocations) ? updates.suggested_collocations : [],
  )

  if (errorLedger === memory.error_ledger && collocations === memory.collocations) return memory
  return { ...memory, error_ledger: errorLedger, collocations }
}

function assertPatch(patch: unknown): asserts patch is PedagogyConfigPatch {
  if (typeof patch !== 'object' || patch === null || Array.isArray(patch)) {
    throw new TypeError('invalid_pedagogy_patch: expected an object')
  }
  const record = patch as Record<string, unknown>
  for (const key of Object.keys(record)) {
    if (!(PATCH_KEYS as readonly string[]).includes(key)) {
      throw new TypeError(`invalid_pedagogy_patch: unknown key ${key}`)
    }
  }
  if (record.register !== undefined && !REGISTERS.includes(record.register as Register)) {
    throw new TypeError('invalid_pedagogy_patch: register')
  }
  if (record.strictness !== undefined && !STRICTNESS.includes(record.strictness as Strictness)) {
    throw new TypeError('invalid_pedagogy_patch: strictness')
  }
  if (
    record.current_level !== undefined &&
    !LEVELS.includes(record.current_level as CEFRLevel)
  ) {
    throw new TypeError('invalid_pedagogy_patch: current_level')
  }
  if (record.target_level !== undefined && !LEVELS.includes(record.target_level as CEFRLevel)) {
    throw new TypeError('invalid_pedagogy_patch: target_level')
  }
  if (record.domain_context !== undefined && typeof record.domain_context !== 'string') {
    throw new TypeError('invalid_pedagogy_patch: domain_context')
  }
}

export function createMemoryStore(
  deps: MemoryStoreDeps,
): UseBoundStore<StoreApi<MemoryStore>> {
  const debounceMs = deps.debounceMs ?? DEFAULT_DEBOUNCE_MS
  if (typeof debounceMs !== 'number' || !Number.isFinite(debounceMs) || debounceMs < 0) {
    throw new TypeError('invalid_memory_store_config: debounceMs must be a finite non-negative number')
  }

  const now = deps.now ?? (() => new Date().toISOString().slice(0, 10))
  const cache = deps.cache ?? createLocalStorageCache()
  const onLanguageLoaded = deps.onLanguageLoaded ?? (() => undefined)
  const createMemory: MemoryFactory =
    deps.createMemory ?? ((langCode, options) => createDefaultMemory(langCode, options).memory)

  let pending: PendingSnapshot | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let inFlight = false
  let trailing = false
  let writePromise: Promise<void> | null = null

  return create<MemoryStore>()((set, get) => {
    const contextFor = (langCode: string): LoadContext => {
      const preset = resolvePreset(langCode)
      const nativeLanguage: LanguageRef = DEFAULT_NATIVE_LANGUAGE
      return {
        activeTargetLanguage: langCode,
        fileName: `compai_memory_${langCode}.json`,
        uiLocale: FALLBACK_LOCALE,
        nativeLanguage,
        label: preset.label,
        direction: preset.direction,
        today: now(),
      }
    }

    const readCache = (langCode: string): LoadResult | null => {
      const raw = cache.read(langCode)
      if (raw === null || raw === undefined) return null
      try {
        const loaded = loadMemory(JSON.stringify(raw), contextFor(langCode))
        return loaded.origin === 'stored' ? loaded : null
      } catch {
        return null
      }
    }

    const runWrite = async (): Promise<void> => {
      if (inFlight) {
        trailing = true
        if (writePromise !== null) await writePromise
        return
      }

      const snapshot = pending
      if (snapshot === null) return
      const session = get().driveSession
      const fileId = snapshot.fileId ?? get().driveFileId
      if (session === null || fileId === null) return

      pending = null
      inFlight = true
      set({ syncStatus: 'syncing', errorKey: null })

      writePromise = (async () => {
        const result = await deps.drive.saveMemoryFile(session.accessToken, fileId, snapshot.memory)
        inFlight = false

        if (get().activeTargetLang === snapshot.language) {
          if (result.ok) {
            set({
              syncStatus: 'saved',
              errorKey: null,
              driveFileId: result.data.fileId,
              lastSyncedAt: laterOf(get().lastSyncedAt, result.data.modifiedTime),
              isDirty: pending !== null,
            })
          } else {
            pending = pending ?? snapshot
            set({ syncStatus: 'error', errorKey: result.error.i18nKey, isDirty: true })
          }
        }

        if (trailing) {
          trailing = false
          await runWrite()
        }
      })()

      await writePromise
    }

    const scheduleSync = (memory: CompAIMemory): void => {
      const language = get().activeTargetLang
      if (language === null) return

      pending = { language, fileId: get().driveFileId, memory }
      set({ isDirty: true })

      if (timer !== null) clearTimeout(timer)
      timer = setTimeout(() => {
        timer = null
        void runWrite()
      }, debounceMs)
    }

    const commit = (next: CompAIMemory): void => {
      const language = get().activeTargetLang
      if (language !== null) cache.write(language, next)
      set({ memory: next })
      scheduleSync(next)
    }

    const loadLanguageMemory: MemoryStoreActions['loadLanguageMemory'] = async (
      langCode,
      options,
    ) => {
      if (typeof langCode !== 'string' || langCode.trim() === '') {
        throw new TypeError('invalid_target_language_code: expected a non-empty language code')
      }
      if (
        options?.force !== true &&
        get().memory !== null &&
        get().activeTargetLang === langCode
      ) {
        return
      }

      // The previous language's snapshot must leave this session, but a slow Drive response must
      // not block the switch: its completion is guarded by the snapshot's own language tag.
      if (timer !== null) {
        clearTimeout(timer)
        timer = null
      }
      if (!inFlight && pending !== null && get().driveSession !== null) void runWrite()

      const requestId = get().activeRequestId + 1
      set({
        activeRequestId: requestId,
        activeTargetLang: langCode,
        memory: null,
        origin: null,
        driveFileId: null,
        lastSyncedAt: null,
        errorKey: null,
        noticeKey: null,
        diagnostics: [],
        syncStatus: 'syncing',
        isDirty: false,
      })

      const session = get().driveSession
      if (session === null) {
        const cached = readCache(langCode)
        if (cached !== null) {
          set({
            memory: cached.memory,
            origin: cached.origin,
            diagnostics: cached.diagnostics,
            syncStatus: 'offline',
            noticeKey: 'drive.notices.cacheFallback',
          })
        } else {
          set({
            memory: createMemory(langCode),
            origin: 'factory',
            diagnostics: [],
            syncStatus: 'offline',
            noticeKey: 'drive.notices.localMode',
          })
        }
        onLanguageLoaded(langCode)
        return
      }

      const result = await deps.drive.findOrCreateMemoryFile(session.accessToken, langCode)

      if (get().activeRequestId !== requestId || get().activeTargetLang !== langCode) return

      if (result.ok) {
        set({
          memory: result.data.memory,
          origin: result.data.origin,
          diagnostics: result.data.diagnostics,
          driveFileId: result.data.fileId,
          lastSyncedAt: laterOf(null, result.data.modifiedTime),
          syncStatus: 'idle',
          errorKey: null,
          noticeKey: null,
          isDirty: false,
        })
        cache.write(langCode, result.data.memory)
        onLanguageLoaded(langCode)
        return
      }

      if (result.error.code === 'NETWORK_ERROR' || result.error.code === 'QUOTA_OR_RATE_429') {
        const cached = readCache(langCode)
        if (cached !== null) {
          set({
            memory: cached.memory,
            origin: cached.origin,
            diagnostics: cached.diagnostics,
            syncStatus: 'error',
            errorKey: result.error.i18nKey,
            noticeKey: 'drive.notices.cacheFallback',
          })
          return
        }
      }

      set({ memory: null, origin: null, syncStatus: 'error', errorKey: result.error.i18nKey })
    }

    const applyTurnUpdates: MemoryStoreActions['applyTurnUpdates'] = (updates) => {
      const memory = get().memory
      if (memory === null) return
      const next = mergeMemory(memory, updates, now())
      if (next === memory) return
      commit(next)
    }

    const appendSessionTurns: MemoryStoreActions['appendSessionTurns'] = (date, turns) => {
      const memory = get().memory
      if (memory === null) return
      if (parseSessionDate(date) === null) return

      const valid = turns.filter(isStorableTurn)
      if (valid.length === 0) return

      const existing = memory.sessions.find((session) => session.date === date)
      const taken = new Set(existing?.turns.map((turn) => turn.id) ?? [])
      const additions: SessionTurn[] = []
      for (const turn of valid) {
        if (taken.has(turn.id)) continue
        taken.add(turn.id)
        additions.push(toStoredTurn(turn))
      }
      if (additions.length === 0) return

      const target: StudySession =
        existing ?? { id: createSessionId(), date, turns: [] }
      const nextSession: StudySession = {
        ...target,
        turns: [...target.turns, ...additions],
      }
      const sessions: readonly StudySession[] =
        existing === undefined
          ? [...memory.sessions, nextSession]
          : memory.sessions.map((session) =>
              session.date === date ? nextSession : session,
            )

      commit({ ...memory, sessions })
    }

    const updatePedagogyConfig: MemoryStoreActions['updatePedagogyConfig'] = async (patch) => {
      assertPatch(patch)
      const memory = get().memory
      if (memory === null) return

      const next: CompAIMemory = {
        ...memory,
        pedagogy_config: {
          register: patch.register ?? memory.pedagogy_config.register,
          domain_context: patch.domain_context ?? memory.pedagogy_config.domain_context,
          strictness: patch.strictness ?? memory.pedagogy_config.strictness,
        },
        learner_profile: {
          ...memory.learner_profile,
          current_level: patch.current_level ?? memory.learner_profile.current_level,
          target_level: patch.target_level ?? memory.learner_profile.target_level,
        },
      }
      commit(next)
    }

    const setErrorStatus: MemoryStoreActions['setErrorStatus'] = (id, status) => {
      if (status !== 'active' && status !== 'resolved') {
        throw new TypeError('invalid_error_status: expected active or resolved')
      }
      const memory = get().memory
      if (memory === null) return
      const index = memory.error_ledger.findIndex((entry) => entry.id === id)
      if (index < 0) return
      const entry = memory.error_ledger[index]
      if (entry === undefined) return
      const errorLedger = memory.error_ledger.map((candidate, candidateIndex) =>
        candidateIndex === index ? { ...entry, status } : candidate,
      )
      commit({ ...memory, error_ledger: errorLedger })
    }

    const removeError: MemoryStoreActions['removeError'] = (id) => {
      const memory = get().memory
      if (memory === null) return
      const index = memory.error_ledger.findIndex((entry) => entry.id === id)
      if (index < 0) return
      const errorLedger = memory.error_ledger.filter((_entry, candidateIndex) => candidateIndex !== index)
      commit({ ...memory, error_ledger: errorLedger })
    }

    const replaceMemory: MemoryStoreActions['replaceMemory'] = async (memory) => {
      const language = get().activeTargetLang
      if (language === null || memory.language_config.target_language.code !== language) {
        throw new TypeError('invalid_memory_replace: target language mismatch')
      }
      if (
        typeof memory.schema_version !== 'number' ||
        !Array.isArray(memory.error_ledger) ||
        !Array.isArray(memory.collocations)
      ) {
        throw new TypeError('invalid_memory_replace: incomplete memory record')
      }

      const current = get().memory
      const next = current === null ? memory : { ...memory, language_config: current.language_config }
      const session = get().driveSession

      if (session !== null && get().driveFileId === null) {
        set({ memory: next })
        await get().connectDrive(session)
        return
      }

      commit(next)
    }

    const flushPendingSync: MemoryStoreActions['flushPendingSync'] = async () => {
      if (timer !== null) {
        clearTimeout(timer)
        timer = null
      }
      if (inFlight && writePromise !== null) await writePromise
      if (pending === null) return
      if (get().driveSession === null) return
      await runWrite()
    }

    const retrySync: MemoryStoreActions['retrySync'] = async () => {
      if (pending === null) return
      if (get().driveSession === null) return
      await runWrite()
    }

    const connectDrive: MemoryStoreActions['connectDrive'] = async (session) => {
      if (typeof session.accessToken !== 'string' || session.accessToken.trim() === '') {
        throw new TypeError('invalid_token: expected a non-empty access token')
      }

      set({ driveSession: { accessToken: session.accessToken } })

      const language = get().activeTargetLang
      const memory = get().memory
      if (language === null || memory === null) return

      const found = await deps.drive.findOrCreateMemoryFile(session.accessToken, language)
      if (!found.ok) {
        if (get().activeTargetLang === language) {
          set({ syncStatus: 'error', errorKey: found.error.i18nKey })
        }
        return
      }

      set({ driveFileId: found.data.fileId })
      pending = { language, fileId: found.data.fileId, memory: get().memory ?? memory }
      set({ isDirty: true })
      await runWrite()
    }

    const disconnectDrive: MemoryStoreActions['disconnectDrive'] = () => {
      set({ driveSession: null, driveFileId: null, syncStatus: 'offline' })
    }

    const reset: MemoryStoreActions['reset'] = () => {
      if (timer !== null) {
        clearTimeout(timer)
        timer = null
      }
      pending = null
      trailing = false
      inFlight = false
      writePromise = null

      const language = get().activeTargetLang
      if (language !== null) {
        try {
          cache.clear(language)
        } catch {
          /* nothing to clear */
        }
      }

      set({ ...initialState, activeRequestId: get().activeRequestId + 1, driveSession: null })
    }

    return {
      ...initialState,
      loadLanguageMemory,
      applyTurnUpdates,
      appendSessionTurns,
      updatePedagogyConfig,
      setErrorStatus,
      removeError,
      replaceMemory,
      flushPendingSync,
      retrySync,
      connectDrive,
      disconnectDrive,
      reset,
    }
  })
}

export const useMemoryStore = createMemoryStore({
  drive: {
    findOrCreateMemoryFile: (token, langCode, options) =>
      findOrCreateMemoryFile(token, langCode, options),
    saveMemoryFile: (token, fileId, memory) => saveMemoryFile(token, fileId, memory),
  },
})
