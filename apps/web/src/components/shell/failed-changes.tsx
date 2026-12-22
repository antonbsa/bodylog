import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle"
import { useLocation } from "react-router"
import { useQueryClient } from "@tanstack/react-query"

import { createFallbackApiError } from "@/api/client"
import { outbox, retryFailedChange } from "@/api/outbox-store"
import { waterQueue } from "@/api/water-queue-store"
import { Button } from "@/components/busy-button"
import { useLanguage } from "@/hooks/use-language"
import { useOutboxEntries } from "@/hooks/use-outbox"
import { useTabNavigate } from "@/hooks/use-tab-navigate"
import { useToast } from "@/hooks/use-toast"
import { useWaterQueueEntries } from "@/hooks/use-water-queue"
import { formatDayMonth } from "@/lib/date-format"
import { formatApiErrorMessage } from "@/lib/error-text"
import { formatDisplayNumber } from "@/lib/number-format"
import type { OutboxEntry } from "@/lib/outbox"
import type { WaterQueueEntry } from "@/lib/water-queue"
import type { ErrorCode } from "@contracts/http"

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
        {/* Icon as tall as the text line, so it sits on the first line without an offset. */}
        <WarningCircle aria-hidden className="shrink-0" size={20} />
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

function FailedWaterChange({ entry }: { entry: WaterQueueEntry }) {
  const { language, t } = useLanguage()

  return (
    <div
      className="grid gap-2 rounded-lg border border-destructive/40 p-3 text-sm"
      data-slot="failed-change"
      role="alert"
    >
      <p className="flex items-start gap-2">
        <WarningCircle aria-hidden className="shrink-0" size={20} />
        {t(
          entry.op === "delete" ? "sync.failed.waterUndo" : "sync.failed.water",
          {
            date: formatDayMonth(language, entry.date),
            ml: formatDisplayNumber(language, entry.amountMl),
          },
        )}{" "}
        {entry.errorCode
          ? formatApiErrorMessage(
              language,
              createFallbackApiError(entry.errorCode as ErrorCode),
            )
          : null}
      </p>
      <div className="flex">
        <Button
          onClick={() => waterQueue.discard(entry.id)}
          type="button"
          variant="plain"
        >
          {t("sync.failed.discard")}
        </Button>
      </div>
    </div>
  )
}

/** The failed changes, each with its way out; the strip on the tab bar covers the rest of the sync state. */
export function FailedChanges() {
  const failed = useOutboxEntries().filter((entry) => entry.status === "failed")
  const failedWater = useWaterQueueEntries().filter(
    (entry) => entry.status === "failed",
  )

  if (failed.length + failedWater.length === 0) {
    return null
  }

  return (
    <div className="mb-3 grid gap-2" data-slot="failed-changes">
      {failed.map((entry) => (
        <FailedChange entry={entry} key={entry.date} />
      ))}
      {failedWater.map((entry) => (
        <FailedWaterChange entry={entry} key={entry.id} />
      ))}
    </div>
  )
}
