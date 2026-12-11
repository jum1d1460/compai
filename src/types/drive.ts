import type {
  CompAIMemory,
  LanguageRef,
  LoadResult,
  UILocale,
} from './memory'

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file' as const
export const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files' as const
export const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files' as const

export type DriveErrorCode =
  | 'TOKEN_EXPIRED_401'
  | 'QUOTA_OR_RATE_429'
  | 'NETWORK_ERROR'
  | 'DRIVE_API_ERROR'
  | 'GIS_NOT_LOADED'

export type DriveErrorI18nKey =
  | 'drive.errors.tokenExpired'
  | 'drive.errors.quota'
  | 'drive.errors.network'
  | 'drive.errors.api'
  | 'drive.errors.gisNotLoaded'

export interface DriveErrorInfo {
  readonly code: DriveErrorCode
  readonly i18nKey: DriveErrorI18nKey
  readonly httpStatus?: number
}

export class DriveError extends Error implements DriveErrorInfo {
  readonly code: DriveErrorCode
  readonly i18nKey: DriveErrorI18nKey
  readonly httpStatus?: number

  constructor(info: DriveErrorInfo) {
    super(info.i18nKey)
    this.name = 'DriveError'
    this.code = info.code
    this.i18nKey = info.i18nKey
    if (info.httpStatus !== undefined) this.httpStatus = info.httpStatus
  }
}

export type DriveResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: DriveError }

export interface DriveTokenInfo {
  readonly accessToken: string
  readonly expiresAt: number
  readonly scope: string
}

export interface GoogleTokenRequest {
  readonly clientId: string
  readonly scope: string
}

export interface GoogleTokenResponse {
  readonly access_token: string
  readonly expires_in: number
  readonly scope: string
}

export interface GoogleIdentityBoundary {
  requestAccessToken(request: GoogleTokenRequest): Promise<GoogleTokenResponse>
}

export interface DriveDeps {
  readonly fetchImpl?: typeof fetch
  readonly googleIdentity?: GoogleIdentityBoundary
  readonly now?: () => Date
  readonly newBoundary?: () => string
}

export interface DriveMemoryOptions {
  readonly uiLocale?: UILocale
  readonly nativeLanguage?: LanguageRef
  readonly folderId?: string
  readonly today?: string
}

export interface DriveMemoryFile extends LoadResult {
  readonly fileId: string
  readonly modifiedTime: string
}

export interface SaveMemoryResult {
  readonly fileId: string
  readonly modifiedTime: string
}

export type MemoryFactory = (
  langCode: string,
  options?: { readonly uiLocale?: UILocale; readonly nativeLanguage?: LanguageRef },
) => CompAIMemory
