import { useState } from "react"
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"
import { Check } from "@phosphor-icons/react/dist/csr/Check"

import { LANGUAGES } from "@domain/language"
import type { Language } from "@contracts/auth"
import { formatApiErrorMessage } from "@/lib/error-text"
import { useLanguage } from "@/hooks/use-language"
import { useSaveLanguage } from "@/hooks/use-session-user"
import { useToast } from "@/hooks/use-toast"
import { LANGUAGE_NAMES } from "@/lib/language"
import { cn } from "@/lib/utils"
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import {
  SettingsSection,
  settingsRowClass,
} from "@/routes/settings/components/settings-row"

/** Settings group with the language row; choosing applies at once and saves to the account, reverting if the save fails. */
export function LanguageSection() {
  const { language, setLanguage, t } = useLanguage()
  const toast = useToast()
  // Callbacks live in the mutation options: those of `mutate` are dropped once Settings unmounts, which would skip the revert.
  const saveLanguage = useSaveLanguage(language, (error, confirmedLanguage) => {
    setLanguage(confirmedLanguage)
    toast.showError(formatApiErrorMessage(language, error))
  })
  const [open, setOpen] = useState(false)

  function handleChoose(next: Language) {
    setOpen(false)

    if (next === language) {
      return
    }

    setLanguage(next)
    saveLanguage.mutate({ language: next })
  }

  return (
    <SettingsSection id="language-title" title={t("settings.language.section")}>
      <Sheet onOpenChange={setOpen} open={open}>
        <SheetTrigger asChild>
          <button
            aria-haspopup="dialog"
            className={settingsRowClass}
            type="button"
          >
            {t("settings.language.label")}
            <span className="flex items-center gap-1 text-muted-foreground">
              {LANGUAGE_NAMES[language]}
              <CaretRight aria-hidden size={20} weight="bold" />
            </span>
          </button>
        </SheetTrigger>
        <SheetContent aria-describedby={undefined}>
          <SheetTitle>{t("settings.language.label")}</SheetTitle>
          <div
            aria-label={t("settings.language.label")}
            className="flex flex-col gap-1"
            role="radiogroup"
          >
            {LANGUAGES.map((option) => {
              const isCurrent = option === language

              return (
                <button
                  aria-checked={isCurrent}
                  className={cn(
                    "flex min-h-control items-center gap-3 rounded-md px-3 text-left text-base font-medium text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    isCurrent && "bg-muted",
                  )}
                  key={option}
                  lang={option}
                  onClick={() => handleChoose(option)}
                  role="radio"
                  type="button"
                >
                  <span className="w-6">
                    {isCurrent ? (
                      <Check aria-hidden size={20} weight="bold" />
                    ) : null}
                  </span>
                  {LANGUAGE_NAMES[option]}
                </button>
              )
            })}
          </div>
        </SheetContent>
      </Sheet>
    </SettingsSection>
  )
}
