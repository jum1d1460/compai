import { createDefaultMemory, DEFAULT_NATIVE_LANGUAGE } from '../config/defaultMemory'
import { resolvePreset } from '../config/languagePresets'
import { loadMemory } from './memoryValidator'
import { FALLBACK_LOCALE } from './uiLocale'
import type { CompAIMemory, LoadResult } from '../types/memory'
import {
  DRIVE_FILES_URL,
  DRIVE_UPLOAD_URL,
  DriveError,
  type DriveDeps,
  type DriveErrorCode,
  type DriveErrorI18nKey,
  type DriveMemoryFile,
  type DriveMemoryOptions,
  type DriveResult,
  type SaveMemoryResult,
} from '../types/drive'

export const DRIVE_ERROR_I18N_KEYS: Readonly<Record<DriveErrorCode, DriveErrorI18nKey>> =
  Object.freeze({
    TOKEN_EXPIRED_401: 'drive.errors.tokenExpired',
    QUOTA_OR_RATE_429: 'drive.errors.quota',
    NETWORK_ERROR: 'drive.errors.network',
    DRIVE_API_ERROR: 'drive.errors.api',
    GIS_NOT_LOADED: 'drive.errors.gisNotLoaded',
  })

export function createDriveError(code: DriveErrorCode, httpStatus?: number): DriveError {
  const i18nKey = DRIVE_ERROR_I18N_KEYS[code]
  return httpStatus === undefined
    ? new DriveError({ code, i18nKey })
    : new DriveError({ code, i18nKey, httpStatus })
}

const LANGUAGE_CODE = /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/
const FOLDER_ID = /^[A-Za-z0-9_-]+$/

function guard(field: string, value: unknown): TypeError {
  return new TypeError(`invalid_${field}: ${String(value)} is not a valid value`)
}

function assertLanguageCode(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !LANGUAGE_CODE.test(value)) throw guard('language_code', value)
}

function assertToken(value: unknown): asserts value is string {
  if (typeof value !== 'string' || value.trim() === '') throw guard('token', value)
}

function assertFileId(value: unknown): asserts value is string {
  if (typeof value !== 'string' || value.trim() === '') throw guard('file_id', value)
}

function assertFolderId(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !FOLDER_ID.test(value)) throw guard('folder_id', value)
}

export function memoryFileName(langCode: string): string {
  assertLanguageCode(langCode)
  return `compai_memory_${langCode}.json`
}

export function serializeMemoryForDrive(memory: CompAIMemory): string {
  return JSON.stringify({
    schema_version: memory.schema_version,
    language_config: memory.language_config,
    pedagogy_config: memory.pedagogy_config,
    learner_profile: memory.learner_profile,
    error_ledger: memory.error_ledger,
    collocations: memory.collocations,
  })
}

export function buildMultipartBody(
  metadata: Readonly<Record<string, unknown>>,
  content: string,
  boundary: string,
): { readonly body: string; readonly contentType: string } {
  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: application/json',
    '',
    content,
    `--${boundary}--`,
    '',
  ].join('\r\n')

  return { body, contentType: `multipart/related; boundary=${boundary}` }
}

function defaultBoundary(): string {
  const cryptoApi = globalThis.crypto as { randomUUID?: () => string } | undefined
  if (typeof cryptoApi?.randomUUID === 'function') return cryptoApi.randomUUID()
  return `compai-${Date.now().toString(36)}`
}

type Attempt =
  | { readonly ok: true; readonly response: Response }
  | { readonly ok: false; readonly error: DriveError }

async function perform(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
): Promise<Attempt> {
  let response: Response
  try {
    response = await fetchImpl(url, init)
  } catch {
    return { ok: false, error: createDriveError('NETWORK_ERROR') }
  }

  if (!response.ok) {
    if (response.status === 401) return { ok: false, error: createDriveError('TOKEN_EXPIRED_401', 401) }
    if (response.status === 429) return { ok: false, error: createDriveError('QUOTA_OR_RATE_429', 429) }
    return { ok: false, error: createDriveError('DRIVE_API_ERROR', response.status) }
  }

  return { ok: true, response }
}

async function readJson(response: Response): Promise<unknown | null> {
  try {
    return (await response.json()) as unknown
  } catch {
    return null
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

interface RemoteFile {
  readonly id: string
  readonly modifiedTime: string
}

function compareText(left: string, right: string): number {
  if (left < right) return -1
  if (left > right) return 1
  return 0
}

function compareTime(left: string, right: string): number {
  const leftMs = Date.parse(left)
  const rightMs = Date.parse(right)
  if (Number.isNaN(leftMs) || Number.isNaN(rightMs)) return compareText(left, right)
  if (leftMs === rightMs) return 0
  return leftMs < rightMs ? -1 : 1
}

function selectNewest(files: readonly RemoteFile[]): RemoteFile | null {
  const sorted = [...files].sort(
    (left, right) => compareTime(right.modifiedTime, left.modifiedTime) || compareText(left.id, right.id),
  )
  return sorted[0] ?? null
}

function parseFileList(payload: unknown): RemoteFile[] | null {
  if (!isObject(payload)) return null
  const files = payload.files
  if (!Array.isArray(files)) return null

  const parsed: RemoteFile[] = []
  for (const entry of files) {
    if (!isObject(entry)) continue
    if (!nonEmptyString(entry.id) || !nonEmptyString(entry.modifiedTime)) continue
    parsed.push({ id: entry.id, modifiedTime: entry.modifiedTime })
  }
  return parsed
}

function parseFileMeta(payload: unknown): RemoteFile | null {
  if (!isObject(payload)) return null
  if (!nonEmptyString(payload.id) || !nonEmptyString(payload.modifiedTime)) return null
  return { id: payload.id, modifiedTime: payload.modifiedTime }
}

function loadContextFor(
  langCode: string,
  options: DriveMemoryOptions | undefined,
  deps: DriveDeps | undefined,
) {
  const preset = resolvePreset(langCode)
  const now = deps?.now?.() ?? new Date()
  return {
    activeTargetLanguage: langCode,
    fileName: memoryFileName(langCode),
    uiLocale: options?.uiLocale ?? FALLBACK_LOCALE,
    nativeLanguage: options?.nativeLanguage ?? DEFAULT_NATIVE_LANGUAGE,
    label: preset.label,
    direction: preset.direction,
    today: options?.today ?? now.toISOString().slice(0, 10),
  }
}

function buildListUrl(fileName: string, folderId: string | undefined): string {
  const clauses = [`name = '${fileName}'`, 'trashed = false']
  if (folderId !== undefined) clauses.push(`'${folderId}' in parents`)
  const query = clauses.join(' and ')
  return (
    `${DRIVE_FILES_URL}?q=${encodeURIComponent(query)}` +
    `&fields=files(id,name,modifiedTime)` +
    `&orderBy=${encodeURIComponent('modifiedTime desc')}` +
    '&pageSize=100&spaces=drive'
  )
}

async function listFiles(
  token: string,
  fileName: string,
  folderId: string | undefined,
  deps: DriveDeps | undefined,
): Promise<DriveResult<RemoteFile[]>> {
  const fetchImpl = deps?.fetchImpl ?? globalThis.fetch
  const attempt = await perform(fetchImpl, buildListUrl(fileName, folderId), {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  })
  if (!attempt.ok) return { ok: false, error: attempt.error }

  const payload = await readJson(attempt.response)
  const files = parseFileList(payload)
  if (files === null) return { ok: false, error: createDriveError('DRIVE_API_ERROR') }
  return { ok: true, data: files }
}

async function downloadFile(
  token: string,
  fileId: string,
  deps: DriveDeps | undefined,
): Promise<DriveResult<string>> {
  const fetchImpl = deps?.fetchImpl ?? globalThis.fetch
  const attempt = await perform(
    fetchImpl,
    `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?alt=media`,
    { method: 'GET', headers: { Authorization: `Bearer ${token}` } },
  )
  if (!attempt.ok) return { ok: false, error: attempt.error }

  try {
    return { ok: true, data: await attempt.response.text() }
  } catch {
    return { ok: false, error: createDriveError('DRIVE_API_ERROR') }
  }
}

async function upload(
  token: string,
  url: string,
  metadata: Readonly<Record<string, unknown>>,
  content: string,
  method: 'POST' | 'PATCH',
  deps: DriveDeps | undefined,
): Promise<DriveResult<RemoteFile>> {
  const fetchImpl = deps?.fetchImpl ?? globalThis.fetch
  const boundary = deps?.newBoundary?.() ?? defaultBoundary()
  const { body, contentType } = buildMultipartBody(metadata, content, boundary)

  const attempt = await perform(fetchImpl, url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': contentType,
    },
    body,
  })
  if (!attempt.ok) return { ok: false, error: attempt.error }

  const payload = await readJson(attempt.response)
  const meta = parseFileMeta(payload)
  if (meta === null) return { ok: false, error: createDriveError('DRIVE_API_ERROR') }
  return { ok: true, data: meta }
}

export async function findOrCreateMemoryFile(
  token: string,
  langCode: string,
  options?: DriveMemoryOptions,
  deps?: DriveDeps,
): Promise<DriveResult<DriveMemoryFile>> {
  assertLanguageCode(langCode)
  assertToken(token)
  const folderId = options?.folderId
  if (folderId !== undefined) assertFolderId(folderId)

  const fileName = memoryFileName(langCode)
  const ctx = loadContextFor(langCode, options, deps)

  const listed = await listFiles(token, fileName, folderId, deps)
  if (!listed.ok) return { ok: false, error: listed.error }

  const found = selectNewest(listed.data)
  if (found !== null) {
    const downloaded = await downloadFile(token, found.id, deps)
    if (!downloaded.ok) return { ok: false, error: downloaded.error }

    const loaded: LoadResult = loadMemory(downloaded.data, ctx)
    return {
      ok: true,
      data: {
        fileId: found.id,
        modifiedTime: found.modifiedTime,
        memory: loaded.memory,
        origin: loaded.origin,
        diagnostics: loaded.diagnostics,
      },
    }
  }

  const factory = createDefaultMemory(langCode, {
    uiLocale: ctx.uiLocale,
    nativeLanguage: ctx.nativeLanguage,
  })
  const serialized = serializeMemoryForDrive(factory.memory)
  const validated = loadMemory(serialized, ctx)

  const metadata: Record<string, unknown> = {
    name: fileName,
    mimeType: 'application/json',
  }
  if (folderId !== undefined) metadata.parents = [folderId]

  const created = await upload(
    token,
    `${DRIVE_UPLOAD_URL}?uploadType=multipart&fields=${encodeURIComponent('id,modifiedTime')}`,
    metadata,
    serialized,
    'POST',
    deps,
  )
  if (!created.ok) return { ok: false, error: created.error }

  return {
    ok: true,
    data: {
      fileId: created.data.id,
      modifiedTime: created.data.modifiedTime,
      memory: validated.memory,
      origin: 'factory',
      diagnostics: validated.diagnostics,
    },
  }
}

export async function saveMemoryFile(
  token: string,
  fileId: string,
  memory: CompAIMemory,
  deps?: DriveDeps,
): Promise<DriveResult<SaveMemoryResult>> {
  assertToken(token)
  assertFileId(fileId)

  const serialized = serializeMemoryForDrive(memory)
  const updated = await upload(
    token,
    `${DRIVE_UPLOAD_URL}/${encodeURIComponent(fileId)}?uploadType=multipart&fields=${encodeURIComponent('id,modifiedTime')}`,
    { mimeType: 'application/json' },
    serialized,
    'PATCH',
    deps,
  )
  if (!updated.ok) return { ok: false, error: updated.error }

  return {
    ok: true,
    data: { fileId: updated.data.id, modifiedTime: updated.data.modifiedTime },
  }
}
