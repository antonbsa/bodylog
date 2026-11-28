import { useState } from "react"

import { HistoryWeekCard, WeekAverages } from "./components/HistoryWeekCard"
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

const MISSING = "—"
// Placeholder rows besides "Média"; a typical week card has about this many records.
const PLACEHOLDER_ROWS = 5
const NO_AVERAGES = {
  bodyFatPercentage: null,
  musclePercentage: null,
  weightKg: null,
  disposition: null,
  restingMetabolismKcal: null,
  sleepHours: null,
  waistCm: null,
}

const HISTORY_VIEWS: Array<{ label: string; value: HistoryView }> = [
  { label: "Simples", value: "simple" },
  { label: "Detalhado", value: "detailed" },
]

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
  return (
    <section aria-busy={error === null} aria-label="Semana">
      <div className="week-title">
        <span>{MISSING}</span>
        <span className="num">{MISSING}</span>
      </div>
      <div className={`card hlist hlist-reserved ${view}`}>
        {error !== null ? (
          <div className="home-error history-error" role="alert">
            <p>{error}</p>
            <button className="btn ghost" onClick={onRetry} type="button">
              Tentar de novo
            </button>
          </div>
        ) : (
          <>
            <WeekAverages averages={NO_AVERAGES} view={view} />
            {Array.from({ length: PLACEHOLDER_ROWS }, (_, index) => (
              <div
                className={
                  view === "detailed" ? "hrow hgrid detailed" : "hrow hgrid"
                }
                key={index}
              >
                <span className="d num">{MISSING}</span>
                <span className="n num">{MISSING}</span>
                <span className="n num">{MISSING}</span>
                <span className="n num">{MISSING}</span>
                <span />
                {view === "detailed" ? (
                  <span className="hsub">
                    {Array.from({ length: 4 }, (_, cell) => (
                      <span className="n num" key={cell}>
                        {MISSING}
                      </span>
                    ))}
                  </span>
                ) : null}
              </div>
            ))}
          </>
        )}
      </div>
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
      <div className="history-head">
        <PageTitle>Histórico</PageTitle>
        <div
          aria-label="Visualização"
          className="seg compact"
          role="radiogroup"
        >
          {HISTORY_VIEWS.map((item) => (
            <button
              aria-checked={item.value === view}
              key={item.value}
              onClick={() => chooseView(item.value)}
              role="radio"
              type="button"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {isEmpty ? (
        <section aria-label="Histórico vazio" className="card">
          <p className="empty-msg">Nenhuma medida ainda.</p>
          <button
            className="btn block"
            onClick={() => openDate(getTodayIsoDate())}
            type="button"
          >
            Registrar hoje
          </button>
        </section>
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
            <div className="load-more">
              {state.loadMoreError !== null ? (
                <p className="load-more-error" role="alert">
                  {state.loadMoreError}
                </p>
              ) : null}
              <button
                className="btn ghost"
                disabled={state.isLoadingMore}
                onClick={loadMore}
                type="button"
              >
                {state.isLoadingMore ? "Carregando…" : "Carregar mais"}
              </button>
            </div>
          ) : null}
        </>
      )}
    </>
  )
}
