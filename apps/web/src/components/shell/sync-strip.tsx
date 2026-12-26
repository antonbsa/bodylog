import { useEffect, useState } from "react"
import { Check } from "@phosphor-icons/react/dist/csr/Check"
import { CircleNotch } from "@phosphor-icons/react/dist/csr/CircleNotch"
import { CloudArrowUp } from "@phosphor-icons/react/dist/csr/CloudArrowUp"
import { CloudSlash } from "@phosphor-icons/react/dist/csr/CloudSlash"

import { useLanguage } from "@/hooks/use-language"
import { useOnlineStatus } from "@/hooks/use-online-status"
import {
  useIsSyncing,
  useLastSync,
  useOutboxEntries,
  usePendingProfileCount,
} from "@/hooks/use-outbox"
import { useWaterQueueEntries } from "@/hooks/use-water-queue"
import { cn } from "@/lib/utils"
import { SYNCED_VISIBLE_MS, syncStripState } from "@/lib/sync-strip"

const ICON_SIZE = 16

/** What the sync status says: offline, syncing, waiting, then a short "synced"; null while there is nothing to say. */
function useSyncStatus() {
  const { t } = useLanguage()
  const online = useOnlineStatus()
  const syncing = useIsSyncing()
  const lastSync = useLastSync()
  const pendingCount =
    useOutboxEntries().filter((entry) => entry.status === "pending").length +
    useWaterQueueEntries().filter((entry) => entry.status === "pending")
      .length +
    usePendingProfileCount()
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

  // The last state outlives the status, so the strip keeps its content while it collapses.
  const [shown, setShown] = useState(state)

  if (state && (state.kind !== shown?.kind || state.count !== shown.count)) {
    setShown(state)
  }

  const display = state ?? shown

  let word = ""
  let detail = ""
  let icon = null

  if (display) {
    const { count, kind } = display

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

  return { detail, icon, kind: display?.kind, open: state !== null, word }
}

/** The status at the foot of the sidebar. */
export function SyncStatus() {
  const { detail, icon, kind, open, word } = useSyncStatus()

  return (
    // The status region stays mounted so screen readers pick up its updates.
    <div
      className="mt-auto px-3 text-xs text-muted-foreground"
      data-slot="sync-status"
      role="status"
    >
      {open ? (
        <>
          <p
            className={cn(
              "flex items-center gap-2 text-sm font-semibold",
              kind === "synced" ? "text-success" : "text-foreground",
            )}
          >
            {icon}
            {word}
          </p>
          <p>{detail}</p>
        </>
      ) : null}
    </div>
  )
}

/** One line docked on the tab bar. */
export function SyncStrip() {
  const { detail, icon, kind, open, word } = useSyncStatus()

  return (
    // The status region stays mounted so screen readers pick up its updates.
    // It floats above the bar instead of growing it, so the bar keeps its size and background while the strip slides up from the bar edge, clipped so it never draws over the bar.
    <div
      aria-hidden={!open}
      className="pointer-events-none absolute inset-x-0 bottom-full overflow-hidden"
      data-slot="sync-strip"
      role="status"
    >
      <div
        className={cn(
          "text-xs transition duration-200 motion-reduce:transition-none",
          open ? "opacity-100" : "translate-y-full opacity-0",
          kind === "synced"
            ? "bg-success-muted text-success"
            : "bg-muted text-muted-foreground",
        )}
      >
        {kind ? (
          <p className="mx-auto flex max-w-form items-center gap-2 px-gutter py-2">
            {icon}
            <span
              className={cn(
                "font-semibold",
                kind !== "synced" && "text-foreground",
              )}
            >
              {word}
            </span>
            <span className="ml-auto text-right">{detail}</span>
          </p>
        ) : null}
      </div>
    </div>
  )
}
