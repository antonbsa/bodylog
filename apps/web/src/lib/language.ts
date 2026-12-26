import type { Language } from "@contracts/auth"
import { resolveLanguage } from "@domain/language"

export const LANGUAGE_STORAGE_KEY = "weekilo-language"

/** Each language by its own name, so a reader can find theirs whatever language is active. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: "English",
  "pt-BR": "Português (Brasil)",
  es: "Español",
}

/** The BCP 47 locale `Intl` formats a language with; English follows `en-US` (ADR 0056). */
export const INTL_LOCALES: Record<Language, string> = {
  en: "en-US",
  "pt-BR": "pt-BR",
  es: "es",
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
