import { createInstance, type i18n as I18nInstance } from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../locales/en.json'
import es from '../locales/es.json'
import type { UILocale } from '../types/memory'
import { FALLBACK_LOCALE } from '../services/uiLocale'

export { FALLBACK_LOCALE }

export interface CreateI18nOptions {
  readonly lng?: UILocale
  readonly onMissingKey?: (locale: string, key: string) => void
}

export function createI18n(options: CreateI18nOptions = {}): I18nInstance {
  const instance = createInstance()
  instance.use(initReactI18next)

  void instance.init({
    resources: {
      es: { translation: es },
      en: { translation: en },
    },
    lng: options.lng ?? FALLBACK_LOCALE,
    fallbackLng: FALLBACK_LOCALE,
    initAsync: false,
    saveMissing: true,
    interpolation: { escapeValue: false },
    returnNull: false,
    parseMissingKeyHandler: (key) => key,
    missingKeyHandler: (_lngs, _namespace, key) => {
      options.onMissingKey?.(instance.language, key)
    },
  })

  return instance
}
