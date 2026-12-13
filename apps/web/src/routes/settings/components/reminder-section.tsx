import { useState } from "react"
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"

import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

import { formatApiErrorMessage } from "@/lib/error-text"
import { useUpdateProfile } from "@/hooks/use-session-user"
import { usePushReminder } from "@/routes/settings/hooks/use-push-reminder"
import { useToast } from "@/hooks/use-toast"
import { ReminderTimeDialog } from "@/routes/settings/components/reminder-time-dialog"
import {
  SettingsRowText,
  SettingsSection,
  settingsRowClass,
} from "@/routes/settings/components/settings-row"

/** Settings group for the daily logging reminder: a per-device switch and the account's reminder time. */
export function ReminderSection() {
  const toast = useToast()
  const { isBusy, isDenied, isOn, isSupported, toggle, user } =
    usePushReminder()
  const [isTimeDialogOpen, setIsTimeDialogOpen] = useState(false)
  const saveTime = useUpdateProfile()
  const isSavingTime = saveTime.isPending
  const time = user?.reminderTime ?? ""
  const timeZone =
    user?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone

  function handleSaveTime(reminderTime: string) {
    saveTime.mutate(
      { reminderTime },
      {
        onError: (error) => toast.showError(formatApiErrorMessage(error)),
        onSuccess: () => {
          setIsTimeDialogOpen(false)
          toast.showSuccess("Horário salvo")
        },
      },
    )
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
        title="Lembrete"
      >
        <Label
          className={cn(settingsRowClass, "cursor-pointer font-normal")}
          htmlFor="reminder-switch"
        >
          <SettingsRowText
            note={
              !isSupported
                ? "Instale o app na tela de início para receber lembretes"
                : isDenied
                  ? "Permita as notificações nas configurações do sistema ou do navegador."
                  : null
            }
          >
            Lembrar de registrar
          </SettingsRowText>
          {/* Mounting only once the state is known keeps the switch and time row from animating on load. */}
          {isOn === null ? (
            <span aria-hidden className="h-8 w-switch shrink-0" />
          ) : (
            <Switch
              checked={isOn}
              disabled={!isSupported || isBusy || user === null}
              id="reminder-switch"
              onCheckedChange={toggle}
            />
          )}
        </Label>
        {isOn !== null && (
          <Collapsible open={isOn}>
            <CollapsibleContent>
              <button
                className={cn(settingsRowClass, "border-t border-border")}
                onClick={() => setIsTimeDialogOpen(true)}
                type="button"
              >
                <SettingsRowText note={`Fuso: ${timeZone}`}>
                  Horário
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
