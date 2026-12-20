import { useState, type SubmitEvent } from "react"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { isReminderTime } from "@domain/reminder"
import { Button } from "@/components/busy-button"
import { useLanguage } from "@/hooks/use-language"
import { TimePicker } from "@/routes/settings/components/time-picker"

type ReminderTimeDialogProps = {
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (reminderTime: string) => void
  open: boolean
  reminderTime: string
  timeZone: string
}

/** Edits the reminder time; mounted only while open, so each opening starts from the stored value. */
export function ReminderTimeDialog({
  isSaving,
  onOpenChange,
  onSave,
  open,
  reminderTime,
  timeZone,
}: ReminderTimeDialogProps) {
  const { t } = useLanguage()

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t("settings.reminder.timeTitle")}</DialogTitle>
        </DialogHeader>
        {open ? (
          <ReminderTimeForm
            isSaving={isSaving}
            onSave={onSave}
            reminderTime={reminderTime}
            timeZone={timeZone}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function ReminderTimeForm({
  isSaving,
  onSave,
  reminderTime,
  timeZone,
}: Omit<ReminderTimeDialogProps, "onOpenChange" | "open">) {
  const { t } = useLanguage()
  const [time, setTime] = useState(reminderTime)
  const isValid = isReminderTime(time)

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isValid && !isSaving) {
      onSave(time)
    }
  }

  return (
    <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
      <TimePicker
        hint={t("settings.reminder.timeZone", { timeZone })}
        id="field-reminder-time"
        label={t("settings.reminder.time")}
        onChange={setTime}
        value={time}
      />
      <DialogFooter>
        <DialogClose asChild>
          <Button disabled={isSaving} type="button" variant="secondary">
            {t("common.cancel")}
          </Button>
        </DialogClose>
        <Button
          busy={isSaving}
          busyLabel={t("common.saving")}
          disabled={isSaving || !isValid}
          type="submit"
          variant="primary"
        >
          {t("common.save")}
        </Button>
      </DialogFooter>
    </form>
  )
}
