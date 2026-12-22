import { useState, type SubmitEvent } from "react"

import {
  FormSheet,
  FormSheetClose,
  FormSheetContent,
  FormSheetForm,
  FormSheetLayout,
  FormSheetSubmit,
} from "@/components/ui/form-sheet"
import { useLanguage } from "@/hooks/use-language"
import { TimePicker } from "@/routes/settings/components/time-picker"
import { isReminderTime } from "@domain/reminder"

type WaterStopTimeDialogProps = {
  /** The API's refusal of the last save, shown next to the field. */
  error: string
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (stopTime: string) => void
  open: boolean
  stopTime: string
}

/** Edits the time the Drinking window ends; mounted only while open, so each opening starts from the stored value. */
export function WaterStopTimeDialog({
  open,
  onOpenChange,
  ...form
}: WaterStopTimeDialogProps) {
  return (
    <FormSheet onOpenChange={onOpenChange} open={open}>
      <FormSheetContent aria-describedby={undefined}>
        <StopTimeForm {...form} />
      </FormSheetContent>
    </FormSheet>
  )
}

function StopTimeForm({
  error,
  isSaving,
  onSave,
  stopTime,
}: Omit<WaterStopTimeDialogProps, "onOpenChange" | "open">) {
  const { t } = useLanguage()
  const [time, setTime] = useState(stopTime)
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
        title={t("settings.water.stopTime")}
      >
        <TimePicker
          error={error}
          hideLabel
          hint={t("settings.water.stopTimeHint")}
          id="field-water-stop-time"
          label={t("settings.water.stopTime")}
          onChange={setTime}
          value={time}
        />
      </FormSheetLayout>
    </FormSheetForm>
  )
}
