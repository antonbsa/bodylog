import { formatApiErrorMessage } from "@/lib/error-text"
import { useLanguage } from "@/hooks/use-language"
import { useHistoryWeeksQuery } from "@/hooks/use-measurements"
import type { HistoryWeek } from "@contracts/history"

export type HistoryWeeksState = {
  hasMore: boolean
  isLoadingMore: boolean
  loadMoreError: string | null
  message: string | null
  status: "error" | "loaded" | "loading"
  weeks: HistoryWeek[]
}

export function useHistoryWeeks(): {
  loadMore: () => void
  reload: () => void
  state: HistoryWeeksState
} {
  const { language } = useLanguage()
  const query = useHistoryWeeksQuery()

  const weeks = query.data?.pages.flatMap((page) => page.weeks) ?? []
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
