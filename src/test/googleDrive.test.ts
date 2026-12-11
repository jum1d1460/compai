import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DRIVE_FILES_URL,
  DRIVE_UPLOAD_URL,
  DriveError,
  type DriveDeps,
  type DriveResult,
} from '../types/drive'
import type { CompAIMemory } from '../types/memory'
import {
  DRIVE_ERROR_I18N_KEYS,
  buildMultipartBody,
  findOrCreateMemoryFile,
  memoryFileName,
  saveMemoryFile,
  serializeMemoryForDrive,
} from '../services/googleDrive'

interface Call {
  readonly url: string
  readonly init: RequestInit
}

const BOUNDARY = 'test-boundary'

function deps(): DriveDeps {
  return {
    newBoundary: () => BOUNDARY,
    now: () => new Date('2026-12-11T09:00:00.000Z'),
  }
}

function headersOf(init: RequestInit): Record<string, string> {
  return (init.headers ?? {}) as Record<string, string>
}

function stubFetch(handler: (url: string, init: RequestInit) => Response): Call[] {
  const calls: Call[] = []
  vi.stubGlobal('fetch', async (input: unknown, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : String(input)
    const resolved = init ?? {}
    calls.push({ url, init: resolved })
    return handler(url, resolved)
  })
  return calls
}

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

const textResponse = (body: string, status = 200): Response => new Response(body, { status })

const listResponse = (files: unknown[]): Response => jsonResponse({ files })

const uploaded = (id = 'file-new'): Response =>
  jsonResponse({ id, modifiedTime: '2026-12-11T10:00:00.000Z' })

const memoryRecord = (langCode = 'de-DE'): CompAIMemory =>
  JSON.parse(
    JSON.stringify({
      schema_version: 1,
      language_config: {
        ui_locale: 'es',
        native_language: { code: 'es', label: 'Español', direction: 'ltr' },
        target_language: { code: langCode, label: langCode, direction: 'ltr' },
      },
      pedagogy_config: { register: 'neutral', domain_context: '', strictness: 'balanced' },
      learner_profile: { current_level: 'A1', target_level: 'A2', focus_areas: ['vocabulary'] },
      error_ledger: [],
      collocations: [],
      sessions: [],
    }),
  ) as CompAIMemory

const recordJson = (overrides: Record<string, unknown> = {}): string =>
  JSON.stringify({ ...memoryRecord(), ...overrides })

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('memoryFileName', () => {
  it('builds the exact per-language name', () => {
    expect(memoryFileName('de-DE')).toBe('compai_memory_de-DE.json')
    expect(memoryFileName('zh-CN')).toBe('compai_memory_zh-CN.json')
  })

  it.each([
    ['empty', ''],
    ['leading hyphen', '-de'],
    ['trailing hyphen', 'de-'],
    ['dot run', 'de..DE'],
    ['slash', 'de/DE'],
    ['quote', "de'DE"],
    ['space', 'de DE'],
    ['newline', 'de\nDE'],
    ['non-string', 42],
  ])('rejects a %s code before any request', async (_label, value) => {
    const calls = stubFetch(() => listResponse([]))
    await expect(
      findOrCreateMemoryFile('token', value as unknown as string, undefined, deps()),
    ).rejects.toThrow(/invalid_language_code/)
    expect(() => memoryFileName(value as unknown as string)).toThrow(/invalid_language_code/)
    expect(calls).toHaveLength(0)
  })
})

describe('serializeMemoryForDrive', () => {
  it('emits exactly the seven top-level fields', () => {
    const memory = memoryRecord()
    const parsed = JSON.parse(serializeMemoryForDrive(memory)) as Record<string, unknown>
    expect(Object.keys(parsed).sort()).toEqual(
      [
        'schema_version',
        'language_config',
        'pedagogy_config',
        'learner_profile',
        'error_ledger',
        'collocations',
        'sessions',
      ].sort(),
    )
  })

  it('drops extra runtime keys and never serializes settings or sync state', () => {
    const poisoned = {
      ...memoryRecord(),
      apiKey: 'sk-secret',
      googleClientId: 'client-secret',
      syncStatus: 'saved',
      diagnostics: [],
    } as unknown as CompAIMemory

    const text = serializeMemoryForDrive(poisoned)
    expect(text).not.toContain('sk-secret')
    expect(text).not.toContain('client-secret')
    expect(text).not.toContain('syncStatus')
    expect(Object.keys(JSON.parse(text) as Record<string, unknown>)).toHaveLength(7)
  })
})

describe('buildMultipartBody', () => {
  it('emits two parts and a closing boundary', () => {
    const { body, contentType } = buildMultipartBody({ name: 'x.json' }, '{"a":1}', BOUNDARY)

    expect(contentType).toBe(`multipart/related; boundary=${BOUNDARY}`)
    expect(body.match(/--test-boundary/g)).toHaveLength(3)
    expect(body.endsWith(`--${BOUNDARY}--\r\n`)).toBe(true)
    expect(body).toContain('{"name":"x.json"}')
    expect(body).toContain('{"a":1}')
  })
})

describe('discovery', () => {
  it('queries only the exact name and requests the minimum fields', async () => {
    const calls = stubFetch(() => listResponse([]))

    await findOrCreateMemoryFile('token', 'de-DE', undefined, deps())

    const list = calls[0]
    expect(list?.url.startsWith(DRIVE_FILES_URL)).toBe(true)
    expect(decodeURIComponent(list?.url ?? '')).toContain("name = 'compai_memory_de-DE.json'")
    expect(decodeURIComponent(list?.url ?? '')).toContain('trashed = false')
    expect(list?.url).toContain('fields=files(id,name,modifiedTime)')
    expect(decodeURIComponent(list?.url ?? '')).not.toContain('compai_memory_fr-FR.json')
  })

  it('adds the folder clause and rejects an invalid folder id', async () => {
    const calls = stubFetch(() => listResponse([]))
    await findOrCreateMemoryFile('token', 'de-DE', { folderId: 'folder_1' }, deps())
    expect(decodeURIComponent(calls[0]?.url ?? '')).toContain("'folder_1' in parents")

    stubFetch(() => listResponse([]))
    await expect(
      findOrCreateMemoryFile('token', 'de-DE', { folderId: '../etc' }, deps()),
    ).rejects.toThrow(/invalid_folder_id/)
  })

  it('selects deterministically: newest first, then lowest id', async () => {
    const older = { id: 'b', name: 'compai_memory_de-DE.json', modifiedTime: '2026-12-01T00:00:00.000Z' }
    const newer = { id: 'z', name: 'compai_memory_de-DE.json', modifiedTime: '2026-12-10T00:00:00.000Z' }
    const tieLow = { id: 'a', name: 'compai_memory_de-DE.json', modifiedTime: '2026-12-11T00:00:00.000Z' }
    const tieHigh = { id: 'c', name: 'compai_memory_de-DE.json', modifiedTime: '2026-12-11T00:00:00.000Z' }

    const calls = stubFetch((url) =>
      url.includes('alt=media') ? textResponse(recordJson()) : listResponse([older, newer, tieHigh, tieLow]),
    )

    const result = await findOrCreateMemoryFile('token', 'de-DE', undefined, deps())

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.fileId).toBe('a')
    expect(calls.some((call) => call.url.includes('/a?alt=media'))).toBe(true)
    expect(calls).toHaveLength(2)
  })
})

describe('download through loadMemory', () => {
  it('returns the stored record with no diagnostics and no write', async () => {
    const calls = stubFetch((url) =>
      url.includes('alt=media')
        ? textResponse(recordJson())
        : listResponse([{ id: 'file-1', modifiedTime: '2026-12-10T00:00:00.000Z' }]),
    )

    const result = await findOrCreateMemoryFile('token', 'de-DE', undefined, deps())

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.origin).toBe('stored')
    expect(result.data.diagnostics).toEqual([])
    expect(result.data.fileId).toBe('file-1')
    expect(result.data.modifiedTime).toBe('2026-12-10T00:00:00.000Z')
    expect(calls.every((call) => call.init.method === undefined || call.init.method === 'GET')).toBe(
      true,
    )
  })

  it.each([
    ['corrupt json', '{"schema_version":1,', 'invalid_json'],
    ['empty body', '', 'empty_file'],
    ['future version', JSON.stringify({ ...memoryRecord(), schema_version: 99 }), 'unsupported_future_version'],
    [
      'foreign language',
      JSON.stringify({
        ...memoryRecord('fr-FR'),
        language_config: {
          ...memoryRecord('fr-FR').language_config,
          target_language: { code: 'fr-FR', label: 'Français', direction: 'ltr' },
        },
      }),
      'language_mismatch',
    ],
  ])('falls back to the factory on %s without writing', async (_label, body, code) => {
    const calls = stubFetch((url) =>
      url.includes('alt=media')
        ? textResponse(body)
        : listResponse([{ id: 'file-1', modifiedTime: '2026-12-10T00:00:00.000Z' }]),
    )

    const result = await findOrCreateMemoryFile('token', 'de-DE', undefined, deps())

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.origin).toBe('factory')
    expect(result.data.diagnostics.map((entry) => entry.code)).toContain(code)
    expect(calls.every((call) => call.init.method !== 'POST' && call.init.method !== 'PATCH')).toBe(true)
  })
})

describe('creation', () => {
  it('uploads one multipart file with the exact name', async () => {
    const calls = stubFetch((url) =>
      url.startsWith(DRIVE_UPLOAD_URL)
        ? uploaded()
        : url.includes('alt=media')
          ? textResponse('')
          : listResponse([]),
    )

    const result = await findOrCreateMemoryFile('token', 'de-DE', undefined, deps())

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.origin).toBe('factory')
    expect(result.data.fileId).toBe('file-new')

    const create = calls[1]
    expect(create?.url.startsWith(DRIVE_UPLOAD_URL)).toBe(true)
    expect(create?.url).toContain('uploadType=multipart')
    expect(create?.init.method).toBe('POST')
    expect(headersOf(create?.init ?? {}).Authorization).toBe('Bearer token')
    expect(headersOf(create?.init ?? {})['Content-Type']).toBe(
      `multipart/related; boundary=${BOUNDARY}`,
    )

    const body = String(create?.init.body)
    const segments = body.split(`--${BOUNDARY}`)
    const metadata = (segments[1] ?? '').split('\r\n\r\n')[1]?.trim()
    const media = (segments[2] ?? '').split('\r\n\r\n')[1]?.trim()

    expect(JSON.parse(metadata ?? '{}')).toEqual({
      name: 'compai_memory_de-DE.json',
      mimeType: 'application/json',
    })
    expect(Object.keys(JSON.parse(media ?? '{}') as Record<string, unknown>)).toHaveLength(7)
  })

  it('adds the parent when a folder id is configured', async () => {
    const calls = stubFetch((url) =>
      url.startsWith(DRIVE_UPLOAD_URL) ? uploaded() : listResponse([]),
    )

    await findOrCreateMemoryFile('token', 'de-DE', { folderId: 'folder_1' }, deps())

    const body = String(calls[1]?.init.body)
    expect(body).toContain('"parents":["folder_1"]')
  })
})

describe('update', () => {
  it('patches the existing file and never renames it', async () => {
    const calls = stubFetch(() => uploaded('file-1'))

    const result = await saveMemoryFile('token', 'file-1', memoryRecord(), deps())

    expect(result.ok).toBe(true)
    expect(calls).toHaveLength(1)
    expect(calls[0]?.init.method).toBe('PATCH')
    expect(calls[0]?.url).toContain(`/file-1?uploadType=multipart`)

    const body = String(calls[0]?.init.body)
    const metadata = body.split(`--${BOUNDARY}`)[1]?.split('\r\n\r\n')[1]?.trim()
    expect(metadata).not.toContain('name')
  })

  it('rejects an empty file id before any request', async () => {
    const calls = stubFetch(() => uploaded())
    await expect(saveMemoryFile('token', '', memoryRecord(), deps())).rejects.toThrow(
      /invalid_file_id/,
    )
    expect(calls).toHaveLength(0)
  })

  it('does not fall back to create on 404', async () => {
    const calls = stubFetch(() => textResponse('missing', 404))

    const result = await saveMemoryFile('token', 'gone', memoryRecord(), deps())

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('DRIVE_API_ERROR')
    expect(result.error.httpStatus).toBe(404)
    expect(calls).toHaveLength(1)
    expect(calls[0]?.init.method).toBe('PATCH')
  })
})

describe('error mapping', () => {
  it('maps 401 to TOKEN_EXPIRED_401', async () => {
    stubFetch(() => textResponse('nope', 401))
    const result = await findOrCreateMemoryFile('token', 'de-DE', undefined, deps())
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('TOKEN_EXPIRED_401')
    expect(result.error.i18nKey).toBe('drive.errors.tokenExpired')
  })

  it('maps 401 on the media call and performs no create', async () => {
    const calls = stubFetch((url) =>
      url.includes('alt=media')
        ? textResponse('nope', 401)
        : listResponse([{ id: 'file-1', modifiedTime: '2026-12-10T00:00:00.000Z' }]),
    )

    const result = await findOrCreateMemoryFile('token', 'de-DE', undefined, deps())

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('TOKEN_EXPIRED_401')
    expect(calls).toHaveLength(2)
  })

  it('maps 429 to QUOTA_OR_RATE_429', async () => {
    stubFetch(() => textResponse('slow down', 429))
    const result = await saveMemoryFile('token', 'file-1', memoryRecord(), deps())
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('QUOTA_OR_RATE_429')
    expect(result.error.httpStatus).toBe(429)
  })

  it('maps a transport rejection to NETWORK_ERROR without a status', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('failed to fetch')
    })

    const result = await saveMemoryFile('token', 'file-1', memoryRecord(), deps())

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('NETWORK_ERROR')
    expect(result.error.httpStatus).toBeUndefined()
  })

  it.each([403, 404, 500])('maps %i to DRIVE_API_ERROR with the status', async (status) => {
    stubFetch(() => textResponse('boom', status))
    const result = await saveMemoryFile('token', 'file-1', memoryRecord(), deps())
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('DRIVE_API_ERROR')
    expect(result.error.httpStatus).toBe(status)
  })

  it('maps a malformed success body to DRIVE_API_ERROR', async () => {
    stubFetch(() => textResponse('not json', 200))
    const result = await saveMemoryFile('token', 'file-1', memoryRecord(), deps())
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('DRIVE_API_ERROR')
    expect(result.error.httpStatus).toBeUndefined()
  })

  it('exposes one key per code', () => {
    expect(DRIVE_ERROR_I18N_KEYS).toEqual({
      TOKEN_EXPIRED_401: 'drive.errors.tokenExpired',
      QUOTA_OR_RATE_429: 'drive.errors.quota',
      NETWORK_ERROR: 'drive.errors.network',
      DRIVE_API_ERROR: 'drive.errors.api',
      GIS_NOT_LOADED: 'drive.errors.gisNotLoaded',
    })
  })
})

describe('error hygiene', () => {
  it('leaks no secret and no foreign file name', async () => {
    stubFetch(() => textResponse('{"error":"invalid_token_value sk-secret client-secret"}', 403))

    const result: DriveResult<unknown> = await saveMemoryFile(
      'token-abc',
      'file-1',
      memoryRecord(),
      deps(),
    )

    expect(result.ok).toBe(false)
    if (result.ok) return
    const error = result.error
    expect(error).toBeInstanceOf(DriveError)
    expect(error.message).toBe(error.i18nKey)

    const serialized = JSON.stringify({ ...error, message: error.message })
    for (const forbidden of [
      'token-abc',
      'sk-secret',
      'client-secret',
      'compai_memory_fr-FR.json',
      'Bearer',
      'invalid_token_value',
    ]) {
      expect(serialized).not.toContain(forbidden)
    }
  })
})
