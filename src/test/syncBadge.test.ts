import { describe, expect, it } from 'vitest'
import { deriveSyncBadge } from '../components/hooks/useSyncBadge'
import type { DriveSession } from '../store/useMemoryStore'

const SESSION: DriveSession = { accessToken: 'token' }

describe('deriveSyncBadge', () => {
  it('projects the last sync timestamp', () => {
    const model = deriveSyncBadge({
      driveSession: SESSION,
      syncStatus: 'saved',
      isDirty: false,
      lastSyncedAt: '2026-12-11T10:00:00.000Z',
      errorKey: null,
      noticeKey: null,
    })
    expect(model.lastSyncedAt).toBe('2026-12-11T10:00:00.000Z')
  })

  it('follows the five-state derivation order', () => {
    expect(
      deriveSyncBadge({
        driveSession: null,
        syncStatus: 'idle',
        isDirty: true,
        lastSyncedAt: null,
        errorKey: null,
        noticeKey: null,
      }).state,
    ).toBe('offline')

    expect(
      deriveSyncBadge({
        driveSession: SESSION,
        syncStatus: 'saved',
        isDirty: true,
        lastSyncedAt: '2026-12-11T10:00:00.000Z',
        errorKey: null,
        noticeKey: null,
      }).state,
    ).toBe('syncing')

    expect(
      deriveSyncBadge({
        driveSession: SESSION,
        syncStatus: 'idle',
        isDirty: false,
        lastSyncedAt: '2026-12-11T10:00:00.000Z',
        errorKey: null,
        noticeKey: null,
      }).state,
    ).toBe('saved')

    expect(
      deriveSyncBadge({
        driveSession: SESSION,
        syncStatus: 'saved',
        isDirty: false,
        lastSyncedAt: '2026-12-11T10:00:00.000Z',
        errorKey: 'drive.errors.network',
        noticeKey: null,
      }).state,
    ).toBe('error')
  })
})
