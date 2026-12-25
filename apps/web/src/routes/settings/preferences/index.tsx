import { useState, useSyncExternalStore } from "react"

import { PageTitle } from "@/components/page-title"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useLanguage } from "@/hooks/use-language"
import { useSaveHeight, useSessionUser } from "@/hooks/use-session-user"
import { useToast } from "@/hooks/use-toast"
import { useUnits } from "@/hooks/use-units"
import {
  getCalendarWeekStart,
  saveCalendarWeekStart,
} from "@/lib/calendar-week-start"
import { formatApiErrorMessage } from "@/lib/error-text"
import type { MessageKey } from "@domain/messages"
import { cn } from "@/lib/utils"
import { BackLink } from "@/routes/settings/components/back-link"
import { ChoiceRow } from "@/routes/settings/components/choice-row"
import {
  SettingsRow,
  SettingsSection,
  settingsRowClass,
} from "@/routes/settings/components/settings-row"
import { HeightDialog } from "@/routes/settings/preferences/components/height-dialog"
import { LanguageSection } from "@/routes/settings/preferences/components/language-section"
import { formatHeight } from "@/routes/settings/preferences/lib/height"
import {
  getThemePreference,
  setThemePreference,
  subscribeToTheme,
  type ThemePreference,
} from "@/theme"

const THEME_OPTIONS: Array<{ labelKey: MessageKey; value: ThemePreference }> = [
  { labelKey: "settings.theme.system", value: "system" },
  { labelKey: "settings.theme.light", value: "light" },
  { labelKey: "settings.theme.dark", value: "dark" },
]

/** Settings subscreen for what is usually set once: height, language, units, theme and the calendar's first day. */
export function PreferencesScreen() {
  const { language, t } = useLanguage()
  const toast = useToast()
  const user = useSessionUser().data ?? null
  const units = useUnits()
  const [isHeightDialogOpen, setIsHeightDialogOpen] = useState(false)
  const saveHeight = useSaveHeight()
  const isSavingHeight = saveHeight.isPending
  const themePreference = useSyncExternalStore(
    subscribeToTheme,
    getThemePreference,
  )
  const [calendarWeekStart, setCalendarWeekStart] =
    useState(getCalendarWeekStart)

  function handleSaveHeight(heightCm: number) {
    saveHeight.mutate(heightCm, {
      onSuccess: () => {
        setIsHeightDialogOpen(false)
        toast.showSuccess(t("settings.height.saved"))
      },
    })
  }

  function openHeightDialog() {
    saveHeight.reset()
    setIsHeightDialogOpen(true)
  }

  function handleHeightDialogOpenChange(open: boolean) {
    if (!isSavingHeight) {
      setIsHeightDialogOpen(open)
    }
  }

  return (
    <>
      <BackLink />
      <PageTitle>{t("settings.preferences.title")}</PageTitle>

      <SettingsSection id="profile-title" title={t("settings.profile.section")}>
        <SettingsRow
          caret
          disabled={user === null}
          label={t("settings.height.label")}
          note={user?.heightCm === null ? t("settings.height.prompt") : null}
          onClick={openHeightDialog}
          value={
            user ? formatHeight(language, user.heightCm, t, units.length) : "—"
          }
        />
      </SettingsSection>

      <LanguageSection />

      <SettingsSection
        id="appearance-title"
        title={t("settings.appearance.section")}
      >
        <ChoiceRow
          choices={THEME_OPTIONS.map(({ labelKey, value }) => ({
            label: t(labelKey),
            value,
          }))}
          current={themePreference}
          label={t("settings.theme.label")}
          onChoose={setThemePreference}
        />
        <Label
          className={cn(settingsRowClass, "cursor-pointer font-normal")}
          htmlFor="calendar-week-start"
        >
          {t("settings.calendarWeekStart")}
          <Switch
            checked={calendarWeekStart === "sunday"}
            id="calendar-week-start"
            onCheckedChange={(checked) => {
              const next = checked ? "sunday" : "monday"

              saveCalendarWeekStart(next)
              setCalendarWeekStart(next)
            }}
          />
        </Label>
      </SettingsSection>

      <HeightDialog
        error={
          saveHeight.isError
            ? formatApiErrorMessage(language, saveHeight.error)
            : ""
        }
        heightCm={user?.heightCm ?? null}
        isSaving={isSavingHeight}
        lengthUnit={units.length}
        onOpenChange={handleHeightDialogOpenChange}
        onSave={handleSaveHeight}
        open={isHeightDialogOpen}
      />
    </>
  )
}
