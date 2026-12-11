export const LOCALE_KEYS = [
  'app.title',
  'app.loading',
  'app.retry',
  'locale.label',
  'locale.es',
  'locale.en',
  'memory.notices.repaired',
  'memory.notices.dropped',
  'memory.notices.genericPreset',
  'memory.notices.languageMismatch',
  'memory.error.unknown',
  'llm.errors.auth',
  'llm.errors.rateLimit',
  'llm.errors.network',
  'llm.errors.timeout',
  'llm.errors.invalidJson',
] as const

export type LocaleKey = (typeof LOCALE_KEYS)[number]
