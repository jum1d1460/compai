import { afterEach, describe, expect, it, vi } from 'vitest'
import { DRIVE_SCOPE } from '../types/drive'
import type { GisTokenClientConfig } from '../services/googleIdentity'
import { readGoogleGlobal, requestDriveAccessToken } from '../services/googleIdentity'

interface Stub {
  readonly initTokenClient: ReturnType<typeof vi.fn>
  readonly requestAccessToken: ReturnType<typeof vi.fn>
  captured(): GisTokenClientConfig | null
}

function stubGoogle(options: { throwOnInit?: boolean } = {}): Stub {
  let captured: GisTokenClientConfig | null = null
  const requestAccessToken = vi.fn()
  const initTokenClient = vi.fn((config: GisTokenClientConfig) => {
    if (options.throwOnInit === true) throw new Error('gis exploded')
    captured = config
    return { requestAccessToken }
  })

  vi.stubGlobal('google', { accounts: { oauth2: { initTokenClient } } })

  return { initTokenClient, requestAccessToken, captured: () => captured }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('readGoogleGlobal', () => {
  it('returns null when the script is absent', () => {
    vi.stubGlobal('google', undefined)
    expect(readGoogleGlobal()).toBeNull()
  })

  it('returns the global object when present', () => {
    stubGoogle()
    expect(readGoogleGlobal()).not.toBeNull()
  })
})

describe('requestDriveAccessToken', () => {
  it('requests the least-privilege scope and resolves the grant', async () => {
    const stub = stubGoogle()
    const pending = requestDriveAccessToken('client-1', {
      now: () => new Date('2026-12-11T10:00:00.000Z'),
    })

    expect(stub.initTokenClient).toHaveBeenCalledTimes(1)
    const config = stub.captured()
    expect(config?.client_id).toBe('client-1')
    expect(config?.scope).toBe(DRIVE_SCOPE)
    expect(stub.requestAccessToken).toHaveBeenCalledTimes(1)

    config?.callback({ access_token: 'token-1', expires_in: 3599, scope: DRIVE_SCOPE })

    const result = await pending
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.accessToken).toBe('token-1')
    expect(result.data.scope).toBe(DRIVE_SCOPE)
    expect(result.data.expiresAt).toBe(Date.parse('2026-12-11T10:00:00.000Z') + 3599 * 1000)
  })

  it('reports GIS_NOT_LOADED when the script is missing', async () => {
    vi.stubGlobal('google', undefined)
    const result = await requestDriveAccessToken('client-1')

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('GIS_NOT_LOADED')
    expect(result.error.i18nKey).toBe('drive.errors.gisNotLoaded')
  })

  it('maps a consent denial to DRIVE_API_ERROR', async () => {
    const stub = stubGoogle()
    const pending = requestDriveAccessToken('client-1')
    stub.captured()?.callback({ error: 'access_denied' })

    const result = await pending
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('DRIVE_API_ERROR')
  })

  it('maps a blank access token to DRIVE_API_ERROR', async () => {
    const stub = stubGoogle()
    const pending = requestDriveAccessToken('client-1')
    stub.captured()?.callback({ access_token: '   ', expires_in: 10 })

    const result = await pending
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('DRIVE_API_ERROR')
  })

  it('maps a synchronous init failure to DRIVE_API_ERROR', async () => {
    stubGoogle({ throwOnInit: true })
    const result = await requestDriveAccessToken('client-1')

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('DRIVE_API_ERROR')
  })

  it.each([
    ['empty', ''],
    ['whitespace', '   '],
    ['non-string', 42],
  ])('rejects an %s client id before touching the global', async (_label, value) => {
    const stub = stubGoogle()

    await expect(requestDriveAccessToken(value as unknown as string)).rejects.toThrow(
      /invalid_google_client_id/,
    )
    expect(stub.initTokenClient).not.toHaveBeenCalled()
  })

  it('delegates to an injected identity boundary', async () => {
    const requestAccessToken = vi.fn(async () => ({
      access_token: 'injected',
      expires_in: 60,
      scope: DRIVE_SCOPE,
    }))

    const result = await requestDriveAccessToken('client-1', {
      googleIdentity: { requestAccessToken },
      now: () => new Date('2026-12-11T10:00:00.000Z'),
    })

    expect(requestAccessToken).toHaveBeenCalledWith({ clientId: 'client-1', scope: DRIVE_SCOPE })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.accessToken).toBe('injected')
  })

  it('maps a rejecting identity boundary to DRIVE_API_ERROR', async () => {
    const result = await requestDriveAccessToken('client-1', {
      googleIdentity: {
        requestAccessToken: async () => {
          throw new Error('denied')
        },
      },
    })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('DRIVE_API_ERROR')
  })
})
