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
      <div className="field">
        <div className="frow">
          <div className="flabel-wrap">
            <label className="flabel" htmlFor="field-reminder-time">
              Horário
            </label>
            <span className="fhint">Fuso: {timeZone}</span>
          </div>
          <div className="ctl">
            <input
              id="field-reminder-time"
              onChange={(event) => setTime(event.target.value)}
              type="time"
              value={time}
            />
          </div>
        </div>
      </div>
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
