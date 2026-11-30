import { useState, type SubmitEvent } from "react"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { isReminderTime } from "../../../../../domain/reminder"
import { Button } from "../../components/Button"
import { TimePicker } from "../../components/TimePicker"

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
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Horário do lembrete</DialogTitle>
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
        hint={`Fuso: ${timeZone}`}
        id="field-reminder-time"
        label="Horário"
        onChange={setTime}
        value={time}
      />
      <DialogFooter>
        <DialogClose asChild>
          <Button disabled={isSaving} type="button" variant="secondary">
            Cancelar
          </Button>
        </DialogClose>
        <Button
          busy={isSaving}
          busyLabel="Salvando…"
          disabled={isSaving || !isValid}
          type="submit"
          variant="primary"
        >
          Salvar
        </Button>
      </DialogFooter>
    </form>
  )
}
