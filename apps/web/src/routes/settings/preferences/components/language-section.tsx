import { LANGUAGES } from "@domain/language"
import { LENGTH_UNITS, WEIGHT_UNITS } from "@domain/units"
import type { Language } from "@contracts/auth"
import { formatApiErrorMessage } from "@/lib/error-text"
import { useLanguage } from "@/hooks/use-language"
import { useSaveLanguage, useUpdateProfile } from "@/hooks/use-session-user"
import { useToast } from "@/hooks/use-toast"
import { useUnits } from "@/hooks/use-units"
import { LANGUAGE_NAMES } from "@/lib/language"
import { ChoiceRow } from "@/routes/settings/components/choice-row"
import { SettingsSection } from "@/routes/settings/components/settings-row"

const LANGUAGE_CHOICES = LANGUAGES.map((value) => ({
  lang: value,
  label: LANGUAGE_NAMES[value],
  value,
}))

/** Settings group with the language and unit rows; the language applies at once and reverts if the save fails, units apply once saved. */
export function LanguageSection() {
  const { language, setLanguage, t } = useLanguage()
  const toast = useToast()
  const units = useUnits()
  // Callbacks live in the mutation options: those of `mutate` are dropped once Settings unmounts, which would skip the revert.
  const saveLanguage = useSaveLanguage(language, (error, confirmedLanguage) => {
    setLanguage(confirmedLanguage)
    toast.showError(formatApiErrorMessage(language, error))
  })
  const saveUnit = useUpdateProfile({
    onError: (error) => toast.showError(formatApiErrorMessage(language, error)),
  })

  function handleChooseLanguage(next: Language) {
    if (next === language) {
      return
    }

    setLanguage(next)
    saveLanguage.mutate({ language: next })
  }

  return (
    <SettingsSection id="language-title" title={t("settings.language.section")}>
      <ChoiceRow
        choices={LANGUAGE_CHOICES}
        current={language}
        label={t("settings.language.label")}
        onChoose={handleChooseLanguage}
      />
      <ChoiceRow
        choices={WEIGHT_UNITS.map((value) => ({
          label: t(`settings.units.weight.${value}`),
          value,
        }))}
        current={units.weight}
        label={t("settings.units.weight")}
        onChoose={(weightUnit) =>
          weightUnit !== units.weight && saveUnit.mutate({ weightUnit })
        }
      />
      <ChoiceRow
        choices={LENGTH_UNITS.map((value) => ({
          label: t(`settings.units.length.${value}`),
          value,
        }))}
        current={units.length}
        label={t("settings.units.length")}
        onChoose={(lengthUnit) =>
          lengthUnit !== units.length && saveUnit.mutate({ lengthUnit })
        }
      />
    </SettingsSection>
  )
}
