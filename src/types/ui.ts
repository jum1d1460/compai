export type ViewId = 'studio' | 'voice' | 'wiki' | 'settings'

export interface ClipboardPort {
  writeText(text: string): Promise<void>
}

export interface DownloadPort {
  (fileName: string, content: string, mimeType?: string): Promise<void>
}
