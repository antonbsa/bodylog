import { useState, type SubmitEvent } from "react"
import { Dialog, Flex } from "@radix-ui/themes"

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
    <Dialog.Root onOpenChange={onOpenChange} open={open}>
      <Dialog.Content aria-describedby={undefined} maxWidth="420px">
        <Dialog.Title>Horário do lembrete</Dialog.Title>
        {open ? (
          <ReminderTimeForm
            isSaving={isSaving}
            onSave={onSave}
            reminderTime={reminderTime}
            timeZone={timeZone}
          />
        ) : null}
      </Dialog.Content>
    </Dialog.Root>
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
    <form noValidate onSubmit={handleSubmit}>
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
      <Flex className="dialog-actions" direction="column" gap="2" mt="4">
        <Dialog.Close>
          <Button
            disabled={isSaving}
            fullWidth
            type="button"
            variant="secondary"
          >
            Cancelar
          </Button>
        </Dialog.Close>
        <Button
          busy={isSaving}
          busyLabel="Salvando…"
          disabled={isSaving || !isValid}
          fullWidth
          type="submit"
          variant="primary"
        >
          Salvar
        </Button>
      </Flex>
    </form>
  )
}
