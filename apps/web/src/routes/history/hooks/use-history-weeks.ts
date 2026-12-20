import { formatApiErrorMessage } from "@/lib/error-text"
import { useLanguage } from "@/hooks/use-language"
import { useHistoryWeeksQuery } from "@/hooks/use-measurements"
import { useMemo } from "react"

import { useOutboxEntries } from "@/hooks/use-outbox"
import { useSessionUser } from "@/hooks/use-session-user"
import { getTodayIsoDate } from "@/lib/date-format"
import { overlayHistoryWeeks, type MarkedWeek } from "@/lib/outbox-overlay"

export type HistoryWeeksState = {
  hasMore: boolean
  isLoadingMore: boolean
  loadMoreError: string | null
  message: string | null
  status: "error" | "loaded" | "loading"
  weeks: MarkedWeek[]
}

export function useHistoryWeeks(): {
  loadMore: () => void
  reload: () => void
  state: HistoryWeeksState
} {
  const { language } = useLanguage()
  const query = useHistoryWeeksQuery()

  const entries = useOutboxEntries()
  const heightCm = useSessionUser().data?.heightCm ?? null
  const serverWeeks = query.data?.pages
  const weeks = useMemo(
    () =>
      overlayHistoryWeeks(
        serverWeeks?.flatMap((page) => page.weeks) ?? [],
        entries,
        getTodayIsoDate(),
        heightCm,
      ),
    [entries, heightCm, serverWeeks],
  )
  const status = query.data ? "loaded" : query.isError ? "error" : "loading"

  return {
    loadMore: () => {
      query.fetchNextPage()
    },
    reload: () => {
      query.refetch()
    },
    state: {
      hasMore: query.hasNextPage,
      isLoadingMore: query.isFetchingNextPage,
      loadMoreError: query.isFetchNextPageError
        ? formatApiErrorMessage(language, query.error)
        : null,
      message:
        status === "error" && query.error
          ? formatApiErrorMessage(language, query.error)
          : null,
      status,
      weeks,
    },
  }
}
