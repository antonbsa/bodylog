import { useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { TextField } from "@radix-ui/themes"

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
  // Only the latest change may settle the draft and the cache, so a slow earlier save can't overwrite a later one.
  const latestChange = useRef(0)
  const time = draftTime ?? user?.reminderTime ?? ""
  const timeZone =
    user?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone

  function handleTimeChange(value: string) {
    const change = ++latestChange.current

    setDraftTime(value)

    // A cleared field has no valid time to save yet.
    if (!isReminderTime(value)) {
      return
    }

    updateProfile({ reminderTime: value })
      .then((updated) => {
        if (change === latestChange.current) {
          queryClient.setQueryData(queryKeys.sessionUser, updated)
          setDraftTime(null)
        }
      })
      .catch((error: unknown) => {
        if (change === latestChange.current) {
          setDraftTime(null)
          toast.showError(formatApiErrorMessage(error))
        }
      })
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
              <TextField.Root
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
