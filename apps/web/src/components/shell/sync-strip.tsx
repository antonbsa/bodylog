import { useEffect, useState } from "react"
import { Check } from "@phosphor-icons/react/dist/csr/Check"
import { CircleNotch } from "@phosphor-icons/react/dist/csr/CircleNotch"
import { CloudArrowUp } from "@phosphor-icons/react/dist/csr/CloudArrowUp"
import { CloudSlash } from "@phosphor-icons/react/dist/csr/CloudSlash"

import { useLanguage } from "@/hooks/use-language"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useIsSyncing, useLastSync, useOutboxEntries } from "@/hooks/use-outbox"
import { cn } from "@/lib/utils"
import { SYNCED_VISIBLE_MS, syncStripState } from "@/lib/sync-strip"

const ICON_SIZE = 16

/** One line docked on the tab bar: offline, syncing, waiting, then a short "synced". */
export function SyncStrip() {
  const { t } = useLanguage()
  const online = useOnlineStatus()
  const syncing = useIsSyncing()
  const lastSync = useLastSync()
  const pendingCount = useOutboxEntries().filter(
    (entry) => entry.status === "pending",
  ).length
  const [now, setNow] = useState(() => Date.now())

  // Re-evaluates once the confirmation window of a fresh run has passed.
  useEffect(() => {
    if (!lastSync) {
      return
    }

    const current = Date.now()
    const remaining = lastSync.at + SYNCED_VISIBLE_MS - current

    setNow(current)

    if (remaining <= 0) {
      return
    }

    const timer = setTimeout(() => setNow(Date.now()), remaining)

    return () => clearTimeout(timer)
  }, [lastSync])

  const state = syncStripState({
    lastSync,
    now,
    online,
    pendingCount,
    syncing,
  })

  let word = ""
  let detail = ""
  let icon = null

  if (state) {
    const { count, kind } = state

    if (kind === "offline") {
      word = t("sync.strip.offline")
      detail =
        count === 0
          ? t("sync.strip.offlineSaved")
          : t("sync.strip.onDevice", { count })
      icon = <CloudSlash aria-hidden size={ICON_SIZE} />
    } else if (kind === "syncing") {
      word = t("sync.strip.syncing")
      detail = t("sync.strip.count", { count })
      icon = (
        <CircleNotch
          aria-hidden
          className="animate-spin motion-reduce:animate-none"
          size={ICON_SIZE}
        />
      )
    } else if (kind === "pending") {
      word = t("sync.pendingSave")
      detail = t("sync.strip.count", { count })
      icon = <CloudArrowUp aria-hidden size={ICON_SIZE} />
    } else {
      word = t("sync.strip.synced")
      detail = t("sync.strip.saved", { count })
      icon = <Check aria-hidden size={ICON_SIZE} weight="bold" />
    }
  }

  return (
    // The status region stays mounted so screen readers pick up its updates.
    <div data-slot="sync-strip" role="status">
      {state ? (
        <div
          className={cn(
            "text-xs",
            state.kind === "synced"
              ? "bg-success-muted text-success"
              : "bg-muted text-muted-foreground",
          )}
        >
          <p className="mx-auto flex max-w-form items-center gap-2 px-gutter py-2">
            {icon}
            <span
              className={cn(
                "font-semibold",
                state.kind !== "synced" && "text-foreground",
              )}
            >
              {word}
            </span>
            <span className="ml-auto text-right">{detail}</span>
          </p>
        </div>
      ) : null}
    </div>
  )
}
