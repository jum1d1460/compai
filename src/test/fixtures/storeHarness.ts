import { createDefaultMemory } from '../../config/defaultMemory'
import type {
  DriveMemoryFile,
  DriveResult,
  SaveMemoryResult,
} from '../../types/drive'
import type { CompAIMemory } from '../../types/memory'

export interface FakeDriveCall {
  readonly method: 'findOrCreateMemoryFile' | 'saveMemoryFile'
  readonly token: string
  readonly langCode?: string
  readonly fileId?: string
  readonly memory?: CompAIMemory
}

export interface FakeDrivePort {
  findOrCreateMemoryFile(
    token: string,
    langCode: string,
    options?: { readonly folderId?: string; readonly uiLocale?: 'es' | 'en' },
  ): Promise<DriveResult<DriveMemoryFile>>
  saveMemoryFile(
    token: string,
    fileId: string,
    memory: CompAIMemory,
  ): Promise<DriveResult<SaveMemoryResult>>
  readonly calls: readonly FakeDriveCall[]
}

export interface FakeDriveOptions {
  readonly onFind?: (token: string, langCode: string) => Promise<DriveResult<DriveMemoryFile>>
  readonly onSave?: (
    token: string,
    fileId: string,
    memory: CompAIMemory,
  ) => Promise<DriveResult<SaveMemoryResult>>
}

export const FIXED_MODIFIED_TIME = '2026-12-11T10:00:00.000Z'

export function makeLoadResult(
  langCode: string,
  overrides: Partial<DriveMemoryFile> = {},
): DriveMemoryFile {
  return {
    fileId: `file-${langCode}`,
    modifiedTime: FIXED_MODIFIED_TIME,
    memory: createDefaultMemory(langCode).memory,
    origin: 'stored',
    diagnostics: [],
    ...overrides,
  }
}

export function createFakeDrivePort(options: FakeDriveOptions = {}): FakeDrivePort {
  const calls: FakeDriveCall[] = []

  return {
    calls,
    findOrCreateMemoryFile: async (token, langCode) => {
      calls.push({ method: 'findOrCreateMemoryFile', token, langCode })
      if (options.onFind === undefined) return { ok: true, data: makeLoadResult(langCode) }
      return options.onFind(token, langCode)
    },
    saveMemoryFile: async (token, fileId, memory) => {
      calls.push({ method: 'saveMemoryFile', token, fileId, memory })
      if (options.onSave === undefined) {
        return { ok: true, data: { fileId, modifiedTime: FIXED_MODIFIED_TIME } }
      }
      return options.onSave(token, fileId, memory)
    },
  }
}

export interface Deferred<T> {
  readonly promise: Promise<T>
  resolve(value: T): void
  reject(reason: unknown): void
}

export function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

export function clearBrowserStorage(): void {
  try {
    localStorage.clear()
  } catch {
    /* jsdom always provides storage; a real browser may not */
  }
}
