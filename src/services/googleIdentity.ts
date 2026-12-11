import { DRIVE_SCOPE, type DriveResult, type DriveTokenInfo } from '../types/drive'
import { createDriveError } from './googleDrive'

export interface GisTokenResponse {
  readonly access_token?: string
  readonly expires_in?: number | string
  readonly scope?: string
  readonly error?: string
}

export interface GisTokenClient {
  requestAccessToken(): void
}

export interface GisTokenClientConfig {
  readonly client_id: string
  readonly scope: string
  readonly callback: (response: GisTokenResponse) => void
}

export interface GisOAuth2 {
  initTokenClient(config: GisTokenClientConfig): GisTokenClient
}

export interface GoogleGlobal {
  readonly accounts?: { readonly oauth2?: GisOAuth2 }
}

export interface IdentityDeps {
  readonly googleIdentity?: {
    requestAccessToken(request: {
      readonly clientId: string
      readonly scope: string
    }): Promise<{ readonly access_token: string; readonly expires_in: number; readonly scope: string }>
  }
  readonly now?: () => Date
}

export function readGoogleGlobal(): GoogleGlobal | null {
  const candidate = (globalThis as { google?: unknown }).google
  if (typeof candidate !== 'object' || candidate === null) return null
  return candidate as GoogleGlobal
}

function normalizeExpiry(raw: number | string | undefined): number {
  const seconds = typeof raw === 'number' ? raw : Number(raw ?? Number.NaN)
  return Number.isFinite(seconds) ? seconds : 0
}

function grant(
  response: { access_token?: string; expires_in?: number | string; scope?: string } | undefined,
  now: () => Date,
): DriveResult<DriveTokenInfo> {
  if (response === undefined || typeof response.access_token !== 'string') {
    return { ok: false, error: createDriveError('DRIVE_API_ERROR') }
  }
  if (response.access_token.trim() === '') {
    return { ok: false, error: createDriveError('DRIVE_API_ERROR') }
  }

  return {
    ok: true,
    data: {
      accessToken: response.access_token,
      expiresAt: now().getTime() + normalizeExpiry(response.expires_in) * 1000,
      scope: typeof response.scope === 'string' && response.scope !== '' ? response.scope : DRIVE_SCOPE,
    },
  }
}

/**
 * Acquires one Drive access token through Google Identity Services.
 *
 * The token is held by the caller in memory only. `expiresAt` is recorded for diagnostics and
 * MUST NOT be compared against the local clock: HTTP 401 is the only expiry signal this product
 * trusts (spec FR-005).
 */
export async function requestDriveAccessToken(
  clientId: string,
  deps: IdentityDeps = {},
): Promise<DriveResult<DriveTokenInfo>> {
  if (typeof clientId !== 'string' || clientId.trim() === '') {
    throw new TypeError(`invalid_google_client_id: ${String(clientId)} is not a valid client id`)
  }

  const now = deps.now ?? (() => new Date())

  if (deps.googleIdentity !== undefined) {
    try {
      const response = await deps.googleIdentity.requestAccessToken({
        clientId,
        scope: DRIVE_SCOPE,
      })
      return grant(response, now)
    } catch {
      return { ok: false, error: createDriveError('DRIVE_API_ERROR') }
    }
  }

  const oauth2 = readGoogleGlobal()?.accounts?.oauth2
  if (oauth2 === undefined) {
    return { ok: false, error: createDriveError('GIS_NOT_LOADED') }
  }

  const token = await new Promise<DriveResult<DriveTokenInfo>>((resolve) => {
    let settled = false
    const settle = (result: DriveResult<DriveTokenInfo>): void => {
      if (settled) return
      settled = true
      resolve(result)
    }

    try {
      const client = oauth2.initTokenClient({
        client_id: clientId,
        scope: DRIVE_SCOPE,
        callback: (response) => {
          if (response.error !== undefined) {
            settle({ ok: false, error: createDriveError('DRIVE_API_ERROR') })
            return
          }
          settle(grant(response, now))
        },
      })
      client.requestAccessToken()
    } catch {
      settle({ ok: false, error: createDriveError('DRIVE_API_ERROR') })
    }
  })

  return token
}
