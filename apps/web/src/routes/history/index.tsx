import { useState } from "react"

import { useLanguage } from "@/hooks/use-language"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import {
  HistoryWeekCard,
  WeekAverages,
  WeekTitle,
  getHistoryColumns,
  rowClass,
} from "@/routes/history/components/history-week-card"
import { Button } from "@/components/busy-button"
import { Skeleton } from "@/components/skeleton"
import { PageTitle } from "@/components/page-title"
import { useSessionUser } from "@/hooks/use-session-user"
import { enabledMeasurementFields } from "@/lib/measurement-fields"
import type { OptionalMeasurementField } from "@contracts/auth"
import { useHistoryWeeks } from "@/routes/history/hooks/use-history-weeks"
import { useRefreshOnResume } from "@/hooks/use-refresh-on-resume"
import { useTabNavigate } from "@/hooks/use-tab-navigate"
import { getTodayIsoDate } from "@/lib/date-format"
import {
  getHistoryView,
  saveHistoryView,
  type HistoryView,
} from "@/routes/history/lib/history-view"

const switchOptionClass = "grid h-full place-items-center rounded-md px-2"
const switchOnClass = "bg-segment-on text-foreground shadow-xs dark:shadow-none"

// Placeholder rows besides the average; a typical week card has about this many records.
const PLACEHOLDER_ROWS = 5

/** Stands in for a week card while loading or after a failed load, so the screen keeps its height. */
function PlaceholderWeek({
  enabled,
  error,
  onRetry,
  view,
}: {
  enabled: readonly OptionalMeasurementField[]
  error: string | null
  onRetry: () => void
  view: HistoryView
}) {
  const { t } = useLanguage()
  const detailed = view === "detailed"
  const columns = getHistoryColumns(enabled)

  return (
    <section aria-busy={error === null} aria-label={t("history.week")}>
      <WeekTitle>
        {error === null ? (
          <>
            <Skeleton className="h-4 w-field" />
            <Skeleton className="h-4 w-8" />
          </>
        ) : (
          <>
            <span>—</span>
            <span className="tabular-nums">—</span>
          </>
        )}
      </WeekTitle>
      <Card
        className={cn(
          "px-0 py-1",
          detailed ? "min-h-history-list-detailed" : "min-h-history-list",
        )}
        data-slot="history-list"
      >
        {error !== null ? (
          <div
            className="grid h-full justify-items-start gap-3 px-4 py-3 text-base"
            role="alert"
          >
            <p>{error}</p>
            <Button onClick={onRetry} type="button" variant="secondary">
              {t("common.retry")}
            </Button>
          </div>
        ) : (
          <>
            <WeekAverages averages={null} enabled={enabled} view={view} />
            <div className="divide-y divide-border">
              {Array.from({ length: PLACEHOLDER_ROWS }, (_, index) =>
                detailed ? (
                  <div
                    className={cn(rowClass, "grid px-1")}
                    data-slot="history-row"
                    data-view="detailed"
                    key={index}
                    style={columns.detailedStyle}
                  >
                    <Skeleton className="h-4 w-full" />
                    {columns.detailed.map((column) => (
                      <Skeleton className="h-4 w-full" key={column.key} />
                    ))}
                  </div>
                ) : (
                  <div
                    className={cn(rowClass, "grid gap-x-1")}
                    data-slot="history-row"
                    data-view="simple"
                    key={index}
                    style={columns.simpleStyle}
                  >
                    <Skeleton className="h-4 w-1/2" />
                    {Array.from(
                      { length: 1 + columns.simple.length },
                      (_, i) => (
                        <Skeleton className="h-6 w-full" key={i} />
                      ),
                    )}
                    <span />
                  </div>
                ),
              )}
            </div>
          </>
        )}
      </Card>
    </section>
  )
}

export function HistoryScreen() {
  const { t } = useLanguage()
  const { loadMore, reload, state } = useHistoryWeeks()
  const { navigate } = useTabNavigate()
  const [view, setView] = useState(getHistoryView)
  const enabled = enabledMeasurementFields(useSessionUser().data)

  useRefreshOnResume(reload)

  function openDate(date: string) {
    navigate(`/entry?date=${date}`, { from: "/history" })
  }

  function chooseView(next: HistoryView) {
    setView(next)
    saveHistoryView(next)
  }

  const isEmpty = state.status === "loaded" && state.weeks.length === 0

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <PageTitle>{t("history.title")}</PageTitle>
        <button
          aria-checked={view === "detailed"}
          aria-label={t("history.view.label")}
          className="flex h-tap shrink-0 gap-1 rounded-lg bg-muted p-1 text-xs font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          onClick={() =>
            chooseView(view === "detailed" ? "simple" : "detailed")
          }
          role="switch"
          type="button"
        >
          <span
            className={cn(
              switchOptionClass,
              view === "simple" && switchOnClass,
            )}
          >
            {t("history.view.simple")}
          </span>
          <span
            className={cn(
              switchOptionClass,
              view === "detailed" && switchOnClass,
            )}
          >
            {t("history.view.detailed")}
          </span>
        </button>
      </div>

      {isEmpty ? (
        <Card aria-label={t("history.empty.label")} asChild className="py-4">
          <section>
            <p className="mt-2 mb-4 text-base text-muted-foreground">
              {t("history.empty.text")}
            </p>
            <Button
              className="w-full"
              onClick={() => openDate(getTodayIsoDate())}
              type="button"
            >
              {t("common.logToday")}
            </Button>
          </section>
        </Card>
      ) : (
        <>
          {state.status === "loaded" ? (
            state.weeks.map((week) => (
              <HistoryWeekCard
                enabled={enabled}
                key={week.summary.weekStartDate}
                onOpenDate={openDate}
                view={view}
                week={week}
              />
            ))
          ) : (
            <PlaceholderWeek
              enabled={enabled}
              error={state.message}
              onRetry={reload}
              view={view}
            />
          )}
          {state.hasMore ? (
            <div className="mt-4 grid gap-2">
              {state.loadMoreError !== null ? (
                <p className="text-center text-sm" role="alert">
                  {state.loadMoreError}
                </p>
              ) : null}
              <Button
                busy={state.isLoadingMore}
                busyLabel={t("common.loading")}
                disabled={state.isLoadingMore}
                className="w-full"
                onClick={loadMore}
                type="button"
                variant="secondary"
              >
                {t("history.loadMore")}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </>
  )
}
