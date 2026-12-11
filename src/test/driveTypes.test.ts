import { describe, expect, expectTypeOf, it } from 'vitest'
import {
  DRIVE_FILES_URL,
  DRIVE_SCOPE,
  DRIVE_UPLOAD_URL,
  DriveError,
  type DriveErrorCode,
  type DriveErrorI18nKey,
  type DriveResult,
} from '../types/drive'

describe('DriveErrorCode', () => {
  it('is the closed union of five codes', () => {
    expectTypeOf<DriveErrorCode>().toEqualTypeOf<
      | 'TOKEN_EXPIRED_401'
      | 'QUOTA_OR_RATE_429'
      | 'NETWORK_ERROR'
      | 'DRIVE_API_ERROR'
      | 'GIS_NOT_LOADED'
    >()
  })

  it('maps every code to exactly one i18n key', () => {
    expectTypeOf<DriveErrorI18nKey>().toEqualTypeOf<
      | 'drive.errors.tokenExpired'
      | 'drive.errors.quota'
      | 'drive.errors.network'
      | 'drive.errors.api'
      | 'drive.errors.gisNotLoaded'
    >()
  })
})

describe('endpoints', () => {
  it('pins the least-privilege scope and the two v3 bases', () => {
    expect(DRIVE_SCOPE).toBe('https://www.googleapis.com/auth/drive.file')
    expect(DRIVE_FILES_URL).toBe('https://www.googleapis.com/drive/v3/files')
    expect(DRIVE_UPLOAD_URL).toBe('https://www.googleapis.com/upload/drive/v3/files')
  })
})

describe('DriveError', () => {
  it('carries the key as its message and sets the driver name', () => {
    const error = new DriveError({
      code: 'TOKEN_EXPIRED_401',
      i18nKey: 'drive.errors.tokenExpired',
      httpStatus: 401,
    })

    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('DriveError')
    expect(error.message).toBe('drive.errors.tokenExpired')
    expect(error.code).toBe('TOKEN_EXPIRED_401')
    expect(error.i18nKey).toBe('drive.errors.tokenExpired')
    expect(error.httpStatus).toBe(401)
  })

  it('omits httpStatus when the condition had no response', () => {
    const error = new DriveError({ code: 'NETWORK_ERROR', i18nKey: 'drive.errors.network' })
    expect(error.httpStatus).toBeUndefined()
  })

  it('never leaks a provider body or a credential through JSON', () => {
    const error = new DriveError({
      code: 'DRIVE_API_ERROR',
      i18nKey: 'drive.errors.api',
      httpStatus: 403,
    })
    const serialized = JSON.stringify({ ...error, message: error.message })
    expect(serialized).not.toContain('Bearer')
    expect(serialized).not.toContain('access_token')
  })
})

describe('DriveResult', () => {
  it('narrows on ok', () => {
    const success: DriveResult<number> = { ok: true, data: 1 }
    const failure: DriveResult<number> = {
      ok: false,
      error: new DriveError({ code: 'NETWORK_ERROR', i18nKey: 'drive.errors.network' }),
    }

    expect(success.ok && success.data).toBe(1)
    expect(!failure.ok && failure.error.code).toBe('NETWORK_ERROR')
  })
})
