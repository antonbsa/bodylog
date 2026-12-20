import { useEffect } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { syncOutbox } from "@/api/outbox-store"
import { flushProfileQueue } from "@/api/profile-queue-store"
import { useRefreshOnResume } from "@/hooks/use-refresh-on-resume"
import { useSessionUser } from "@/hooks/use-session-user"

/** Sends the queued changes and profile edits on open, on resume and when the connection returns; iOS has no Background Sync, so only an open app can (ADR 0063). */
export function useOutboxSync() {
  const queryClient = useQueryClient()
  const userId = useSessionUser().data?.id

  function run() {
    if (userId) {
      syncOutbox(queryClient, userId).catch(() => undefined)
      flushProfileQueue(queryClient, userId).catch(() => undefined)
    }
  }

  useEffect(() => {
    run()
    window.addEventListener("online", run)

    return () => window.removeEventListener("online", run)
    // `run` only closes over the user and the client.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, queryClient])

  useRefreshOnResume(run)
}
