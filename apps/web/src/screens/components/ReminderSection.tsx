import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { isReminderTime } from "../../../../../domain/reminder"
import { formatApiErrorMessage } from "../../../../../infra/errors"
import { updateProfile } from "../../api/auth"
import { queryKeys } from "../../api/queryKeys"
import { usePushReminder } from "../../hooks/usePushReminder"
import { useToast } from "../../hooks/useToast"

/** Ajustes group for the daily logging reminder: a per-device switch and the account's reminder time. */
export function ReminderSection() {
  const queryClient = useQueryClient()
  const toast = useToast()
  const { isBusy, isDenied, isOn, isSupported, toggle, user } =
    usePushReminder()
  const [draftTime, setDraftTime] = useState<string | null>(null)
  const time = draftTime ?? user?.reminderTime ?? ""
  const timeZone =
    user?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone

  function handleTimeChange(value: string) {
    // A cleared field has no valid time to save yet.
    if (!isReminderTime(value)) {
      setDraftTime(value)

      return
    }

    setDraftTime(value)
    updateProfile({ reminderTime: value })
      .then((updated) =>
        queryClient.setQueryData(queryKeys.sessionUser, updated),
      )
      .catch((error: unknown) => toast.showError(formatApiErrorMessage(error)))
      .finally(() => setDraftTime(null))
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
            <label className="set-row reminder-time-row">
              <span className="set-label">
                Horário
                <span className="set-note">Fuso: {timeZone}</span>
              </span>
              <input
                className="reminder-time"
                onChange={(event) => handleTimeChange(event.target.value)}
                type="time"
                value={time}
              />
            </label>
          </div>
        </div>
      </section>
    </>
  )
}
