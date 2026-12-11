import { describe, expect, it } from 'vitest'
import en from '../locales/en.json'
import es from '../locales/es.json'
import defaultMemorySource from '../config/defaultMemory.ts?raw'
import presetSource from '../config/languagePresets.ts?raw'
import serviceSource from '../services/memoryValidator.ts?raw'
import typeSource from '../types/memory.ts?raw'

const presetLabels = ['English (US)', 'Deutsch', 'Français', '中文']

const sourceModules = import.meta.glob('../{components,services,store}/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

describe('preset literals stay in the catalogue', () => {
  it('declares every label in the preset module', () => {
    for (const label of presetLabels) {
      expect(presetSource).toContain(label)
    }
  })

  it.each([
    ['types', typeSource],
    ['services', serviceSource],
    ['factory', defaultMemorySource],
  ])('does not duplicate preset labels in %s', (_layer, source) => {
    for (const label of presetLabels) {
      expect(source).not.toContain(label)
    }
  })
})

describe('LLM error copy stays in the dictionaries', () => {
  const shippedSentences = [es.llm.errors.network, en.llm.errors.network]
  const shippedPhrases = [
    'Check your API key',
    'rate-limiting requests',
    'request took too long',
    'Revisa tu clave de API',
    'está limitando las solicitudes',
    'solicitud tardó demasiado',
    '401 Unauthorized',
    '403 Forbidden',
    '429 Too Many Requests',
  ]

  it('scans the source modules that could render error copy', () => {
    expect(Object.keys(sourceModules).length).toBeGreaterThan(0)
    expect(Object.keys(sourceModules)).toContain('../services/llmClient.ts')
  })

  it.each(Object.entries(sourceModules))(
    'does not inline shipped LLM error copy in %s',
    (_path, source) => {
      for (const sentence of shippedSentences) {
        expect(source).not.toContain(sentence)
      }
      for (const phrase of shippedPhrases) {
        expect(source).not.toContain(phrase)
      }
    },
  )
})

describe('Drive copy stays in the dictionaries', () => {
  const shippedSentences = [
    es.drive.status.idle,
    es.drive.status.syncing,
    es.drive.status.saved,
    es.drive.status.error,
    es.drive.status.offline,
    es.drive.errors.tokenExpired,
    es.drive.errors.quota,
    es.drive.errors.network,
    es.drive.errors.api,
    es.drive.errors.gisNotLoaded,
    es.drive.notices.localMode,
    es.drive.notices.cacheFallback,
    en.drive.status.idle,
    en.drive.status.syncing,
    en.drive.status.saved,
    en.drive.status.error,
    en.drive.status.offline,
    en.drive.errors.tokenExpired,
    en.drive.errors.quota,
    en.drive.errors.network,
    en.drive.errors.api,
    en.drive.errors.gisNotLoaded,
    en.drive.notices.localMode,
    en.drive.notices.cacheFallback,
  ]

  it('scans the store and service modules', () => {
    expect(Object.keys(sourceModules)).toContain('../store/useMemoryStore.ts')
    expect(Object.keys(sourceModules)).toContain('../services/googleDrive.ts')
  })

  it.each(Object.entries(sourceModules))(
    'does not inline shipped Drive copy in %s',
    (_path, source) => {
      for (const sentence of shippedSentences) {
        expect(source).not.toContain(sentence)
      }
    },
  )
})

function flattenLeaves(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return []
  return Object.values(value).flatMap(flattenLeaves)
}

describe('UI copy stays in the dictionaries', () => {
  const shippedSentences = [...flattenLeaves(es), ...flattenLeaves(en)].filter(
    (value) => value.trim().length >= 20,
  )

  it.each(Object.entries(sourceModules))(
    'does not inline a shipped UI sentence in %s',
    (_path, source) => {
      for (const sentence of shippedSentences) {
        expect(source).not.toContain(sentence)
      }
    },
  )
})
