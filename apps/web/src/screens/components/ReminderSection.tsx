import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { formatApiErrorMessage } from "../../../../../infra/errors"
import { updateProfile } from "../../api/auth"
import { queryKeys } from "../../api/queryKeys"
import { usePushReminder } from "../../hooks/usePushReminder"
import { useToast } from "../../hooks/useToast"
import { ReminderTimeDialog } from "./ReminderTimeDialog"

/** Ajustes group for the daily logging reminder: a per-device switch and the account's reminder time. */
export function ReminderSection() {
  const queryClient = useQueryClient()
  const toast = useToast()
  const { isBusy, isDenied, isOn, isSupported, toggle, user } =
    usePushReminder()
  const [isTimeDialogOpen, setIsTimeDialogOpen] = useState(false)
  const [isSavingTime, setIsSavingTime] = useState(false)
  const time = user?.reminderTime ?? ""
  const timeZone =
    user?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone

  function handleSaveTime(reminderTime: string) {
    setIsSavingTime(true)

    updateProfile({ reminderTime })
      .then((updated) => {
        queryClient.setQueryData(queryKeys.sessionUser, updated)
        setIsTimeDialogOpen(false)
        toast.showSuccess("Horário salvo")
      })
      .catch((error: unknown) => toast.showError(formatApiErrorMessage(error)))
      .finally(() => setIsSavingTime(false))
  }

  function handleTimeDialogOpenChange(open: boolean) {
    if (!isSavingTime) {
      setIsTimeDialogOpen(open)
    }
  }

  return (
    <>
      <h2 className="sec-title" id="reminder-title">
        Lembrete
      </h2>
      <section aria-labelledby="reminder-title" className="card">
        <button
          aria-checked={isOn === true}
          className="set-row"
          disabled={!isSupported || isOn === null || isBusy || user === null}
          onClick={toggle}
          role="switch"
          type="button"
        >
          <span className="set-label">
            Lembrar de registrar
            {!isSupported ? (
              <span className="set-note">
                Instale o app na tela de início para receber lembretes
              </span>
            ) : isDenied ? (
              <span className="set-note">
                Permita as notificações nas configurações do sistema ou do
                navegador.
              </span>
            ) : null}
          </span>
          <span aria-hidden="true" className="switch" />
        </button>
        <div
          className="reminder-detail"
          data-open={isOn === true}
          inert={isOn !== true}
        >
          <div className="reminder-detail-inner">
            <button
              className="set-row reminder-time-row"
              onClick={() => setIsTimeDialogOpen(true)}
              type="button"
            >
              <span className="set-label">
                Horário
                <span className="set-note">Fuso: {timeZone}</span>
              </span>
              <span className="set-value">{time}</span>
            </button>
          </div>
        </div>
      </section>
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
