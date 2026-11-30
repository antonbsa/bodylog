import { useState } from "react"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import {
  DETAILED_COLUMNS,
  HistoryWeekCard,
  WeekAverages,
  WeekTitle,
  rowClass,
} from "./components/HistoryWeekCard"
import { Button } from "../components/Button"
import { Skeleton } from "../components/Skeleton"
import { PageTitle } from "./components/PageTitle"
import { useHistoryWeeks } from "../hooks/useHistoryWeeks"
import { useRefreshOnResume } from "../hooks/useRefreshOnResume"
import { useTabNavigate } from "../hooks/useTabNavigate"
import { getTodayIsoDate } from "../utils/date-format"
import {
  getHistoryView,
  saveHistoryView,
  type HistoryView,
} from "../utils/history-view"

const switchOptionClass = "grid h-full place-items-center rounded-md px-2"
const switchOnClass = "bg-segment-on text-foreground shadow-xs dark:shadow-none"

// Placeholder rows besides "Média"; a typical week card has about this many records.
const PLACEHOLDER_ROWS = 5

/** Stands in for a week card while loading or after a failed load, so the screen keeps its height. */
function PlaceholderWeek({
  error,
  onRetry,
  view,
}: {
  error: string | null
  onRetry: () => void
  view: HistoryView
}) {
  const detailed = view === "detailed"

  return (
    <section aria-busy={error === null} aria-label="Semana">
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
              Tentar de novo
            </Button>
          </div>
        ) : (
          <>
            <WeekAverages averages={null} view={view} />
            <div className="divide-y divide-border">
              {Array.from({ length: PLACEHOLDER_ROWS }, (_, index) =>
                detailed ? (
                  <div
                    className={cn(
                      rowClass,
                      "grid grid-cols-history-detailed px-1",
                    )}
                    data-slot="history-row"
                    data-view="detailed"
                    key={index}
                  >
                    <Skeleton className="h-4 w-full" />
                    {DETAILED_COLUMNS.map((column) => (
                      <Skeleton className="h-4 w-full" key={column.key} />
                    ))}
                  </div>
                ) : (
                  <div
                    className={cn(rowClass, "grid grid-cols-history gap-x-1")}
                    data-slot="history-row"
                    data-view="simple"
                    key={index}
                  >
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-6 w-full" />
                    <Skeleton className="h-6 w-full" />
                    <Skeleton className="h-6 w-full" />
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
  const { loadMore, reload, state } = useHistoryWeeks()
  const { navigate } = useTabNavigate()
  const [view, setView] = useState(getHistoryView)

  useRefreshOnResume(reload)

  function openDate(date: string) {
    navigate(`/registro?data=${date}`, { from: "/historico" })
  }

  function chooseView(next: HistoryView) {
    setView(next)
    saveHistoryView(next)
  }

  const isEmpty = state.status === "loaded" && state.weeks.length === 0

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <PageTitle>Histórico</PageTitle>
        <button
          aria-checked={view === "detailed"}
          aria-label="Visualização detalhada"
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
            Simples
          </span>
          <span
            className={cn(
              switchOptionClass,
              view === "detailed" && switchOnClass,
            )}
          >
            Detalhado
          </span>
        </button>
      </div>

      {isEmpty ? (
        <Card aria-label="Histórico vazio" asChild className="py-4">
          <section>
            <p className="mt-2 mb-4 text-base text-muted-foreground">
              Nenhuma medida ainda.
            </p>
            <Button
              className="w-full"
              onClick={() => openDate(getTodayIsoDate())}
              type="button"
            >
              Registrar hoje
            </Button>
          </section>
        </Card>
      ) : (
        <>
          {state.status === "loaded" ? (
            state.weeks.map((week) => (
              <HistoryWeekCard
                key={week.summary.weekStartDate}
                onOpenDate={openDate}
                view={view}
                week={week}
              />
            ))
          ) : (
            <PlaceholderWeek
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
                busyLabel="Carregando…"
                disabled={state.isLoadingMore}
                className="w-full"
                onClick={loadMore}
                type="button"
                variant="secondary"
              >
                Carregar mais
              </Button>
            </div>
          ) : null}
        </>
      )}
    </>
  )
}
