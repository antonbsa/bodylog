/** The languages the app is translated into; English is the base (ADR 0056). */
export const LANGUAGES = ["en", "pt-BR", "es"] as const

export type Language = (typeof LANGUAGES)[number]
