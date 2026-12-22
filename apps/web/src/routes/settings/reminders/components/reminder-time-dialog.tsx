import { useState, type SubmitEvent } from "react"
import {
  FormSheet,
  FormSheetClose,
  FormSheetContent,
  FormSheetForm,
  FormSheetLayout,
  FormSheetSubmit,
} from "@/components/ui/form-sheet"
import { isReminderTime } from "@domain/reminder"
import { useLanguage } from "@/hooks/use-language"
import { TimePicker } from "@/routes/settings/components/time-picker"

type ReminderTimeDialogProps = {
  /** The API's refusal of the last save, shown next to the field. */
  error: string
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (reminderTime: string) => void
  open: boolean
  reminderTime: string
  timeZone: string
}

/** Edits the reminder time; mounted only while open, so each opening starts from the stored value. */
export function ReminderTimeDialog({
  onOpenChange,
  open,
  ...form
}: ReminderTimeDialogProps) {
  return (
    <FormSheet onOpenChange={onOpenChange} open={open}>
      <FormSheetContent aria-describedby={undefined}>
        <ReminderTimeForm {...form} />
      </FormSheetContent>
    </FormSheet>
  )
}

function ReminderTimeForm({
  error,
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
    <FormSheetForm onSubmit={handleSubmit}>
      <FormSheetLayout
        action={
          <FormSheetSubmit
            busy={isSaving}
            busyLabel={t("common.saving")}
            disabled={isSaving || !isValid}
          >
            {t("common.save")}
          </FormSheetSubmit>
        }
        cancel={
          <FormSheetClose disabled={isSaving}>
            {t("common.cancel")}
          </FormSheetClose>
        }
        title={t("settings.reminder.time")}
      >
        <TimePicker
          error={error}
          hideLabel
          hint={t("settings.reminder.timeZone", { timeZone })}
          id="field-reminder-time"
          label={t("settings.reminder.time")}
          onChange={setTime}
          value={time}
        />
      </FormSheetLayout>
    </FormSheetForm>
  )
}
