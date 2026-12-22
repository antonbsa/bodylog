import { useEffect } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { isConfirmedSessionUser } from "@/api/auth"
import { syncOutbox } from "@/api/outbox-store"
import { flushProfileQueue } from "@/api/profile-queue-store"
import { queryKeys } from "@/api/query-keys"
import { syncWaterQueue } from "@/api/water-queue-store"
import { useRefreshOnResume } from "@/hooks/use-refresh-on-resume"
import { useSessionUser } from "@/hooks/use-session-user"

/**
 * Sends the queued changes and profile edits on open, on resume and when the connection returns; iOS has no Background Sync, so only an open app can (ADR 0063).
 * Nothing goes out before the server confirms the session, which a restored user alone does not.
 */
export function useOutboxSync() {
  const queryClient = useQueryClient()
  const { data, isFetching } = useSessionUser()
  const userId = data?.id
  const confirmed =
    userId !== undefined && !isFetching && isConfirmedSessionUser(userId)

  function run() {
    if (!userId) {
      return
    }

    // Opened offline: ask the server now; its answer flips `confirmed`, which runs this again.
    if (!isConfirmedSessionUser(userId)) {
      queryClient
        .refetchQueries(
          { queryKey: queryKeys.sessionUser },
          { cancelRefetch: false },
        )
        .catch(() => undefined)

      return
    }

    syncOutbox(queryClient, userId).catch(() => undefined)
    flushProfileQueue(queryClient, userId).catch(() => undefined)
    syncWaterQueue(queryClient, userId).catch(() => undefined)
  }

  useEffect(() => {
    run()
    window.addEventListener("online", run)

    return () => window.removeEventListener("online", run)
    // `run` only closes over the user, its confirmation and the client.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, confirmed, queryClient])

  useRefreshOnResume(run)
}
