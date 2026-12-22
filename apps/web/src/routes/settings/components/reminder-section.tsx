import { useState } from "react"
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"

import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

import { DEFAULT_REMINDER_TIME } from "@domain/reminder"
import { formatApiErrorMessage } from "@/lib/error-text"
import { useUpdateProfile } from "@/hooks/use-session-user"
import { usePushReminder } from "@/routes/settings/hooks/use-push-reminder"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useLanguage } from "@/hooks/use-language"
import { useToast } from "@/hooks/use-toast"
import { ReminderTimeDialog } from "@/routes/settings/components/reminder-time-dialog"
import {
  SettingsRowText,
  SettingsSection,
  settingsRowClass,
} from "@/routes/settings/components/settings-row"

/** Settings group for the reminders: a per-device switch for each and the account's reminder time. */
export function ReminderSection() {
  const toast = useToast()
  const { language, t } = useLanguage()
  const { isBusy, isDenied, isOn, isSupported, toggle, user } =
    usePushReminder()
  const online = useOnlineStatus()
  const [isTimeDialogOpen, setIsTimeDialogOpen] = useState(false)
  const saveTime = useUpdateProfile()
  const isSavingTime = saveTime.isPending
  const waterEnabled = user?.waterEnabled === true
  // The reminder time also starts the Water window, so it stays editable with only the water reminder on.
  const showsTime = isOn?.daily === true || (isOn?.water && waterEnabled)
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
      <SettingsSection
        className="divide-y-0"
        id="reminder-title"
        title={t("settings.reminder.section")}
      >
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
        {isOn !== null && (
          <Collapsible open={showsTime}>
            <CollapsibleContent>
              <button
                className={cn(settingsRowClass, "border-t border-border")}
                onClick={openTimeDialog}
                type="button"
              >
                <SettingsRowText
                  note={t("settings.reminder.timeZone", { timeZone })}
                >
                  {t("settings.reminder.time")}
                </SettingsRowText>
                <span className="flex items-center gap-1 text-muted-foreground tabular-nums">
                  {time}
                  <CaretRight aria-hidden size={20} weight="bold" />
                </span>
              </button>
            </CollapsibleContent>
          </Collapsible>
        )}
      </SettingsSection>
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
