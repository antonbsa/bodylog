import { useState } from "react"

import { useLanguage } from "@/hooks/use-language"
import { Card } from "@/components/ui/card"
import { SegmentIndicator } from "@/components/ui/segment-indicator"
import { HistoryPlaceholderWeek } from "@/routes/history/components/history-placeholder-week"
import { HistoryTable } from "@/routes/history/components/history-table"
import { HistoryWeekCard } from "@/routes/history/components/history-week-card"
import { Button } from "@/components/busy-button"
import { PageTitle } from "@/components/page-title"
import { useSessionUser } from "@/hooks/use-session-user"
import { enabledMeasurementFields } from "@/lib/measurement-fields"
import { useHistoryWeeks } from "@/routes/history/hooks/use-history-weeks"
import { useIsWideScreen } from "@/hooks/use-is-wide-screen"
import { useRefreshOnResume } from "@/hooks/use-refresh-on-resume"
import { useLoadedFade } from "@/hooks/use-loaded-fade"
import { useTabNavigate } from "@/hooks/use-tab-navigate"
import { getTodayIsoDate } from "@/lib/date-format"
import {
  getHistoryView,
  saveHistoryView,
  type HistoryView,
} from "@/routes/history/lib/history-view"

const switchOptionClass =
  "relative grid h-full place-items-center rounded-md px-2 transition-colors duration-200 data-checked:text-foreground"

export function HistoryScreen() {
  const { t } = useLanguage()
  const { loadMore, reload, state } = useHistoryWeeks()
  const { openPage } = useTabNavigate()
  const [view, setView] = useState(getHistoryView)
  const isWide = useIsWideScreen()
  const enabled = enabledMeasurementFields(useSessionUser().data)

  useRefreshOnResume(reload)

  function openDate(date: string) {
    openPage(`/entry?date=${date}`)
  }

  function chooseView(next: HistoryView) {
    setView(next)
    saveHistoryView(next)
  }

  const loadedFade = useLoadedFade(state.status !== "loaded")
  const isEmpty = state.status === "loaded" && state.weeks.length === 0

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <PageTitle>{t("history.title")}</PageTitle>
        {isWide ? null : (
          // eslint-disable-next-line no-restricted-syntax -- History's Simple/Detailed switch uses 12px text to fit beside the page title
          <button
            aria-checked={view === "detailed"}
            aria-label={t("history.view.label")}
            className="relative flex h-tap shrink-0 gap-1 rounded-lg bg-muted p-1 text-xs font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            onClick={() =>
              chooseView(view === "detailed" ? "simple" : "detailed")
            }
            role="switch"
            type="button"
          >
            <SegmentIndicator />
            <span
              className={switchOptionClass}
              data-state={view === "simple" ? "checked" : "unchecked"}
            >
              {t("history.view.simple")}
            </span>
            <span
              className={switchOptionClass}
              data-state={view === "detailed" ? "checked" : "unchecked"}
            >
              {t("history.view.detailed")}
            </span>
          </button>
        )}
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
          {isWide ? (
            <HistoryTable
              className={loadedFade}
              enabled={enabled}
              onOpenDate={openDate}
              onRetry={reload}
              state={state}
            />
          ) : state.status === "loaded" ? (
            <div className={loadedFade}>
              {state.weeks.map((week) => (
                <HistoryWeekCard
                  enabled={enabled}
                  key={week.summary.weekStartDate}
                  onOpenDate={openDate}
                  view={view}
                  week={week}
                />
              ))}
            </div>
          ) : (
            <HistoryPlaceholderWeek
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
