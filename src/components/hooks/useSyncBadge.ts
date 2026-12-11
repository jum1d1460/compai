import type { StoreApi, UseBoundStore } from 'zustand'
import type { LocaleKey } from '../../types/i18n'
import type { DriveErrorI18nKey } from '../../types/drive'
import type { DriveNoticeKey, MemoryStore, SyncStatus } from '../../store/useMemoryStore'

export interface SyncBadgeModel {
  readonly state: SyncStatus
  readonly statusKey: LocaleKey
  readonly errorKey: DriveErrorI18nKey | null
  readonly noticeKey: DriveNoticeKey | null
  readonly canConnect: boolean
  readonly lastSyncedAt: string | null
}

const STATUS_KEYS: Record<SyncStatus, LocaleKey> = {
  idle: 'drive.status.idle',
  syncing: 'drive.status.syncing',
  saved: 'drive.status.saved',
  error: 'drive.status.error',
  offline: 'drive.status.offline',
}

export function deriveSyncBadge(
  state: Pick<
    MemoryStore,
    'driveSession' | 'syncStatus' | 'isDirty' | 'lastSyncedAt' | 'errorKey' | 'noticeKey'
  >,
): SyncBadgeModel {
  let badge: SyncStatus
  if (state.errorKey !== null) badge = 'error'
  else if (state.driveSession === null) badge = 'offline'
  else if (state.syncStatus === 'syncing' || state.isDirty) badge = 'syncing'
  else if (state.lastSyncedAt !== null && !state.isDirty) badge = 'saved'
  else badge = 'idle'

  return {
    state: badge,
    statusKey: STATUS_KEYS[badge],
    errorKey: state.errorKey,
    noticeKey: state.noticeKey,
    canConnect: state.driveSession === null,
    lastSyncedAt: state.lastSyncedAt,
  }
}

export function useSyncBadge(store: UseBoundStore<StoreApi<MemoryStore>>): SyncBadgeModel {
  const driveSession = store((state) => state.driveSession)
  const syncStatus = store((state) => state.syncStatus)
  const isDirty = store((state) => state.isDirty)
  const lastSyncedAt = store((state) => state.lastSyncedAt)
  const errorKey = store((state) => state.errorKey)
  const noticeKey = store((state) => state.noticeKey)
  return deriveSyncBadge({
    driveSession,
    syncStatus,
    isDirty,
    lastSyncedAt,
    errorKey,
    noticeKey,
  })
}
