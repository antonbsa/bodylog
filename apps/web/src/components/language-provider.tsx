import { useEffect, useMemo, useState, type ReactNode } from "react"

import type { Language } from "@contracts/auth"
import { LanguageContext, type LanguageApi } from "@/hooks/use-language"
import { useSessionUser } from "@/hooks/use-session-user"
import { translate } from "@domain/messages"
import { getInitialLanguage, saveStoredLanguage } from "@/lib/language"

/** Holds the active language: the device's before sign-in, the account's after (the server value wins). */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setActiveLanguage] = useState(getInitialLanguage)
  const [syncedServerLanguage, setSyncedServerLanguage] =
    useState<Language | null>(null)
  const serverLanguage = useSessionUser().data?.language ?? null

  // Adjusted during render so no frame shows the device language after the session arrives.
  if (serverLanguage !== syncedServerLanguage) {
    setSyncedServerLanguage(serverLanguage)

    if (serverLanguage) {
      setActiveLanguage(serverLanguage)
    }
  }

  useEffect(() => {
    if (serverLanguage) {
      saveStoredLanguage(serverLanguage)
    }
  }, [serverLanguage])

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  const api = useMemo<LanguageApi>(
    () => ({
      language,
      setLanguage: (next) => {
        setActiveLanguage(next)
        saveStoredLanguage(next)
      },
      t: (key, params) => translate(language, key, params),
    }),
    [language],
  )

  return (
    <LanguageContext.Provider value={api}>{children}</LanguageContext.Provider>
  )
}
