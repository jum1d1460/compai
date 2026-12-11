import type { ClipboardPort } from '../types/ui'

export const browserClipboard: ClipboardPort = {
  writeText: async (text: string) => {
    if (typeof navigator === 'undefined' || navigator.clipboard === undefined) {
      throw new Error('clipboard_unavailable')
    }
    await navigator.clipboard.writeText(text)
  },
}
