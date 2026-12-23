import type { Language } from "@contracts/auth"
import { LANGUAGES } from "@domain/language"
import en from "@/locales/en.json"
import es from "@/locales/es.json"
import ptBR from "@/locales/pt-BR.json"

type RawKey = keyof typeof en

/** A plural message is stored as `<key>_one` and `<key>_other` and asked for by `<key>` with a numeric `count` param. */
type BaseKey<K extends string> = K extends `${infer Base}_${"one" | "other"}`
  ? Base
  : K

export type MessageKey = BaseKey<RawKey>

export type MessageParams = Record<string, string | number>

export const LANGUAGE_STORAGE_KEY = "weekilo-language"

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
} satisfies Catalogs<RawKey>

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

/** Whether the English catalog has `key`, plural or not; for keys built at runtime, such as an error code's. */
export function hasMessage(key: string): key is MessageKey {
  return Object.hasOwn(en, key) || Object.hasOwn(en, `${key}_other`)
}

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

const pluralRulesByLanguage = new Map<Language, Intl.PluralRules>()

function pluralRules(language: Language): Intl.PluralRules {
  let rules = pluralRulesByLanguage.get(language)

  if (!rules) {
    rules = new Intl.PluralRules(language)
    pluralRulesByLanguage.set(language, rules)
  }

  return rules
}

export type Translate = (key: MessageKey, params?: MessageParams) => string

/** A `translate` over `catalogs`: the message in `language`, or the English one when that catalog lacks the key; `{name}` placeholders take `params`. */
export function createTranslator<K extends string>(catalogs: Catalogs<K>) {
  const lookup = (language: Language, name: string): string | undefined =>
    (catalogs[language] as Partial<Record<string, string>>)[name] ??
    (catalogs.en as Record<string, string>)[name]

  return (language: Language, key: BaseKey<K>, params?: MessageParams) => {
    const form =
      typeof params?.count === "number"
        ? pluralRules(language).select(params.count) === "one"
          ? "one"
          : "other"
        : null
    const message =
      (form ? lookup(language, `${key}_${form}`) : undefined) ??
      lookup(language, key) ??
      key

    return message.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
      params && name in params ? String(params[name]) : placeholder,
    )
  }
}

export const translate = createTranslator<RawKey>(CATALOGS)

/** `translate` bound to `language`, for code that receives the language rather than the `t` of `useLanguage()`. */
export function translatorFor(language: Language): Translate {
  return (key, params) => translate(language, key, params)
}
