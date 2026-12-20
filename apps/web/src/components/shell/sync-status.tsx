import { CloudArrowUp } from "@phosphor-icons/react/dist/csr/CloudArrowUp"
import { CloudSlash } from "@phosphor-icons/react/dist/csr/CloudSlash"
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle"
import { useLocation } from "react-router"
import { useQueryClient } from "@tanstack/react-query"

import { outbox, retryFailedChange } from "@/api/outbox-store"
import { Button } from "@/components/busy-button"
import { useLanguage } from "@/hooks/use-language"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useOutboxEntries } from "@/hooks/use-outbox"
import { useTabNavigate } from "@/hooks/use-tab-navigate"
import { useToast } from "@/hooks/use-toast"
import { formatDayMonth } from "@/lib/date-format"
import type { OutboxEntry } from "@/lib/outbox"

const rowClass =
  "flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground"

function FailedChange({ entry }: { entry: OutboxEntry }) {
  const { language, t } = useLanguage()
  const queryClient = useQueryClient()
  const toast = useToast()
  const { navigate } = useTabNavigate()
  const { pathname } = useLocation()
  const date = formatDayMonth(language, entry.date)

  async function reapply() {
    try {
      await retryFailedChange(queryClient, entry.date)
    } catch {
      toast.showError(t("sync.failed.reapplyError"))
    }
  }

  return (
    <div
      className="grid gap-2 rounded-lg border border-destructive/40 p-3 text-sm"
      data-slot="failed-change"
      role="alert"
    >
      <p className="flex items-start gap-2">
        <WarningCircle aria-hidden className="mt-0.5 shrink-0" size={16} />
        {t(
          entry.failure === "conflict"
            ? "sync.failed.conflict"
            : "sync.failed.rejected",
          { date },
        )}
      </p>
      <div className="flex gap-2">
        {entry.failure === "conflict" ? (
          <Button onClick={reapply} type="button" variant="secondary">
            {t("sync.failed.reapply")}
          </Button>
        ) : (
          <Button
            onClick={() =>
              navigate(`/entry?date=${entry.date}`, { from: pathname })
            }
            type="button"
            variant="secondary"
          >
            {t("sync.failed.edit")}
          </Button>
        )}
        <Button
          onClick={() => outbox.discard(entry.date)}
          type="button"
          variant="plain"
        >
          {t("sync.failed.discard")}
        </Button>
      </div>
    </div>
  )
}

/** The tab screens' sync state: offline, changes waiting, and failed changes with their way out. */
export function SyncStatus() {
  const { t } = useLanguage()
  const online = useOnlineStatus()
  const entries = useOutboxEntries()
  const failed = entries.filter((entry) => entry.status === "failed")
  const pending = entries.length - failed.length

  if (online && entries.length === 0) {
    return null
  }

  return (
    <div className="mb-3 grid gap-2" data-slot="sync-status">
      {online ? null : (
        <p className={rowClass} role="status">
          <CloudSlash aria-hidden size={16} />
          {t("sync.offline")}
        </p>
      )}
      {pending > 0 ? (
        <p className={rowClass} role="status">
          <CloudArrowUp aria-hidden size={16} />
          {t("sync.pending", { count: pending })}
        </p>
      ) : null}
      {failed.map((entry) => (
        <FailedChange entry={entry} key={entry.date} />
      ))}
    </div>
  )
}
