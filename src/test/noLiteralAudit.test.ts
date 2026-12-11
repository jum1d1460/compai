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
