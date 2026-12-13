import { createContext, useContext } from "react"

import type { Language } from "@contracts/auth"
import type { MessageKey, MessageParams } from "@/lib/language"

export type LanguageApi = {
  language: Language
  /** Switches the screens at once; saving the choice to the account is the caller's job. */
  setLanguage: (language: Language) => void
  t: (key: MessageKey, params?: MessageParams) => string
}

export const LanguageContext = createContext<LanguageApi | null>(null)

export function useLanguage(): LanguageApi {
  const api = useContext(LanguageContext)

  if (!api) {
    throw new Error("useLanguage must be used inside LanguageProvider")
  }

  return api
}
