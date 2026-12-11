import en from '../locales/en.json'

type JsonTree = { readonly [key: string]: string | JsonTree }

type Leaves<T> = T extends string
  ? ''
  : {
      [K in keyof T & string]: Leaves<T[K]> extends ''
        ? K
        : `${K}.${Leaves<T[K]>}`
    }[keyof T & string]

export type LocaleKey = Leaves<typeof en>

function isTree(value: unknown): value is JsonTree {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function flattenLocaleKeys(dictionary: unknown, prefix = ''): readonly string[] {
  if (!isTree(dictionary)) return []
  const keys: string[] = []
  for (const [key, value] of Object.entries(dictionary)) {
    const path = prefix.length === 0 ? key : `${prefix}.${key}`
    if (typeof value === 'string') {
      keys.push(path)
    } else if (isTree(value)) {
      keys.push(...flattenLocaleKeys(value, path))
    }
  }
  return keys
}

export const LOCALE_KEYS: readonly LocaleKey[] = flattenLocaleKeys(en) as readonly LocaleKey[]
