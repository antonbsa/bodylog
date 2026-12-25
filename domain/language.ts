/** The languages the app is translated into; English is the base (ADR 0056). */
export const LANGUAGES = ["en", "pt-BR", "es"] as const

export type Language = (typeof LANGUAGES)[number]

function isLanguage(value: unknown): value is Language {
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
