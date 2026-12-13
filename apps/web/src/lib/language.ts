import type { Language } from "@contracts/auth"
import { LANGUAGES } from "@domain/language"
import en from "@/locales/en.json"
import es from "@/locales/es.json"
import ptBR from "@/locales/pt-BR.json"

export type MessageKey = keyof typeof en

export type MessageParams = Record<string, string | number>

export const LANGUAGE_STORAGE_KEY = "bodylog-language"

type Catalogs<K extends string> = Record<
  Language,
  Partial<Record<K, string>>
> & {
  en: Record<K, string>
}

/** English is the source catalog; the others may lack a key and fall back to it (ADR 0056). */
const CATALOGS = {
  en,
  "pt-BR": ptBR,
  es,
} satisfies Catalogs<MessageKey>

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some((language) => language === value)
}

/** The stored choice if valid, else the device's language by prefix (`pt` is pt-BR, `es` is es), else English. */
export function resolveLanguage(
  stored: string | null,
  deviceLanguage: string | undefined,
): Language {
  if (isLanguage(stored)) {
    return stored
  }

  const prefix = deviceLanguage?.toLowerCase().split("-")[0]

  if (prefix === "pt") {
    return "pt-BR"
  }

  return prefix === "es" ? "es" : "en"
}

export function getStoredLanguage(): string | null {
  try {
    return window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
  } catch {
    return null
  }
}

export function saveStoredLanguage(language: Language) {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch {
    // Storage can be blocked; the choice still applies for this page view.
  }
}

/** The language before sign-in: the stored choice, else the device's. */
export function getInitialLanguage(): Language {
  return resolveLanguage(getStoredLanguage(), window.navigator.language)
}

/** A `translate` over `catalogs`: the message in `language`, or the English one when that catalog lacks the key; `{name}` placeholders take `params`. */
export function createTranslator<K extends string>(catalogs: Catalogs<K>) {
  return (language: Language, key: K, params?: MessageParams): string => {
    const message = catalogs[language][key] ?? catalogs.en[key]

    return message.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
      params && name in params ? String(params[name]) : placeholder,
    )
  }
}

export const translate = createTranslator<MessageKey>(CATALOGS)
