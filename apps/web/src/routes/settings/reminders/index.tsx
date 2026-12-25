import { useState } from "react"

import { Card } from "@/components/ui/card"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

import { DEFAULT_REMINDER_TIME } from "@domain/reminder"
import { PageTitle } from "@/components/page-title"
import { formatApiErrorMessage } from "@/lib/error-text"
import { useUpdateProfile } from "@/hooks/use-session-user"
import { useGoal } from "@/hooks/use-goal"
import { usePushReminder } from "@/routes/settings/hooks/use-push-reminder"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useLanguage } from "@/hooks/use-language"
import { useToast } from "@/hooks/use-toast"
import { BackLink } from "@/routes/settings/components/back-link"
import { ReminderTimeDialog } from "@/routes/settings/reminders/components/reminder-time-dialog"
import {
  SettingsRow,
  SettingsRowText,
  settingsRowClass,
} from "@/routes/settings/components/settings-row"

/** Settings subscreen for the reminders: a per-device switch for each, the weekly summary's, and the account's reminder time. */
export function RemindersScreen() {
  const toast = useToast()
  const { language, t } = useLanguage()
  const { isBusy, isDenied, isOn, isSupported, toggle, user } =
    usePushReminder()
  const online = useOnlineStatus()
  const [isTimeDialogOpen, setIsTimeDialogOpen] = useState(false)
  const saveTime = useUpdateProfile()
  const isSavingTime = saveTime.isPending
  const hasNoGoal = useGoal().data?.goal === null
  const waterEnabled = user?.waterEnabled === true
  // The reminder time also starts the Water window, so it stays editable without the daily reminder.
  const waterReminds = isOn?.water === true && waterEnabled
  const showsTime =
    isOn?.daily === true || waterReminds || isOn?.weekly === true
  const timeNote = waterReminds
    ? isOn.daily
      ? "both"
      : "water"
    : isOn?.daily === false && isOn.weekly
      ? "weekly"
      : "daily"
  const time = user?.reminderTime ?? DEFAULT_REMINDER_TIME
  const switchDisabled = !online || !isSupported || isBusy || user === null
  const timeZone =
    user?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone

  function handleSaveTime(reminderTime: string) {
    saveTime.mutate(
      { reminderTime },
      {
        onSuccess: () => {
          setIsTimeDialogOpen(false)
          toast.showSuccess(t("settings.reminder.timeSaved"))
        },
      },
    )
  }

  function openTimeDialog() {
    saveTime.reset()
    setIsTimeDialogOpen(true)
  }

  function handleTimeDialogOpenChange(open: boolean) {
    if (!isSavingTime) {
      setIsTimeDialogOpen(open)
    }
  }

  return (
    <>
      <BackLink />
      <PageTitle>{t("settings.reminder.section")}</PageTitle>
      <Card aria-label={t("settings.reminder.section")} role="region">
        <Label
          className={cn(settingsRowClass, "cursor-pointer font-normal")}
          htmlFor="reminder-switch"
        >
          <SettingsRowText
            note={
              !isSupported
                ? t("settings.reminder.unsupported")
                : isDenied
                  ? t("settings.reminder.denied")
                  : null
            }
          >
            {t("settings.reminder.label")}
          </SettingsRowText>
          {/* Mounting only once the state is known keeps the switch and time row from animating on load. */}
          {isOn === null ? (
            <span aria-hidden className="h-8 w-switch shrink-0" />
          ) : (
            <Switch
              checked={isOn.daily}
              disabled={switchDisabled}
              id="reminder-switch"
              onCheckedChange={() => toggle("daily")}
            />
          )}
        </Label>
        <Label
          className={cn(
            settingsRowClass,
            "cursor-pointer border-t border-border font-normal",
          )}
          htmlFor="water-reminder-switch"
        >
          <SettingsRowText
            note={waterEnabled ? null : t("settings.reminder.waterOff")}
          >
            {t("settings.reminder.waterLabel")}
          </SettingsRowText>
          {isOn === null ? (
            <span aria-hidden className="h-8 w-switch shrink-0" />
          ) : (
            <Switch
              checked={isOn.water}
              disabled={switchDisabled || !waterEnabled}
              id="water-reminder-switch"
              onCheckedChange={() => toggle("water")}
            />
          )}
        </Label>
        <Label
          className={cn(
            settingsRowClass,
            "cursor-pointer border-t border-border font-normal",
          )}
          htmlFor="weekly-summary-switch"
        >
          <SettingsRowText
            note={t(
              hasNoGoal
                ? "settings.reminder.weeklyNoGoal"
                : "settings.reminder.weeklyNote",
            )}
          >
            {t("settings.reminder.weeklyLabel")}
          </SettingsRowText>
          {isOn === null ? (
            <span aria-hidden className="h-8 w-switch shrink-0" />
          ) : (
            <Switch
              checked={isOn.weekly}
              disabled={switchDisabled}
              id="weekly-summary-switch"
              onCheckedChange={() => toggle("weekly")}
            />
          )}
        </Label>
        {isOn !== null && (
          <Collapsible open={showsTime}>
            <CollapsibleContent>
              <SettingsRow
                caret
                className="border-t border-border"
                label={t("settings.reminder.time")}
                note={t(`settings.reminder.timeNote.${timeNote}`)}
                onClick={openTimeDialog}
                value={time}
              />
            </CollapsibleContent>
          </Collapsible>
        )}
      </Card>
      <ReminderTimeDialog
        error={
          saveTime.isError
            ? formatApiErrorMessage(language, saveTime.error)
            : ""
        }
        isSaving={isSavingTime}
        onOpenChange={handleTimeDialogOpenChange}
        onSave={handleSaveTime}
        open={isTimeDialogOpen}
        reminderTime={time}
        timeZone={timeZone}
      />
    </>
  )
}
