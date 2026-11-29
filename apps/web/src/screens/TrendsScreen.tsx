import { useQuery } from "@tanstack/react-query"
import { useState } from "react"

import { formatApiErrorMessage } from "../../../../infra/errors"
import { getTrends } from "../api/trends"
import { queryKeys } from "../api/queryKeys"
import { useRefreshOnResume } from "../hooks/useRefreshOnResume"
import {
  formatDayMonth,
  formatWeekRange,
  getTodayIsoDate,
} from "../utils/date-format"
import { formatFixed } from "../utils/number-format"
import {
  MIN_TREND_POINTS,
  TREND_PERIODS,
  getMetricPoints,
  getPeriodAverage,
  getTrendMetric,
  getTrendWindow,
  getWeeklyAverages,
  getWindowChip,
  hasUnitChoice,
  type TrendMetricKey,
  type TrendPeriod,
  type TrendUnit,
} from "../utils/trends"
import { Skeleton } from "../components/Skeleton"
import { PageTitle } from "./components/PageTitle"
import { ChipIcon } from "./components/WeekCard"
import { TrendChart } from "./components/TrendChart"
import { TrendMetricSheet } from "./components/TrendMetricSheet"

export function TrendsScreen() {
  const [metricKey, setMetricKey] = useState<TrendMetricKey>("weightKg")
  const [unit, setUnit] = useState<TrendUnit>("%")
  const [period, setPeriod] = useState<TrendPeriod>("30")
  const query = useQuery({ queryFn: getTrends, queryKey: queryKeys.trends })

  useRefreshOnResume(() => {
    query.refetch()
  })

  const metric = getTrendMetric(metricKey, unit)
  const points = query.data?.points
  const metricPoints = points ? getMetricPoints(points, metric.key, unit) : []
  const window = getTrendWindow(metricPoints, period, getTodayIsoDate())
  const hasEnough = window.points.length >= MIN_TREND_POINTS
  const weeks = hasEnough ? getWeeklyAverages(window.points, window.start) : []
  const chip = getWindowChip(weeks, metric)

  return (
    <>
      <PageTitle>Tendências</PageTitle>

      <TrendMetricSheet
        metricKey={metricKey}
        onSelect={setMetricKey}
        points={points}
        unit={unit}
      />

      {hasUnitChoice(metricKey) ? (
        <div aria-label="Unidade" className="seg unit" role="radiogroup">
          {(["%", "kg"] as const).map((item) => (
            <button
              aria-checked={item === unit}
              key={item}
              onClick={() => setUnit(item)}
              role="radio"
              type="button"
            >
              {item}
            </button>
          ))}
        </div>
      ) : null}

      <div aria-label="Período" className="seg period" role="radiogroup">
        {TREND_PERIODS.map((item) => (
          <button
            aria-checked={item.value === period}
            key={item.value}
            onClick={() => setPeriod(item.value)}
            role="radio"
            type="button"
          >
            {item.label}
          </button>
        ))}
      </div>

      {points === undefined ? (
        <section
          aria-busy={!query.isError}
          aria-label="Tendência"
          className={
            query.isError
              ? "card trend-reserved"
              : "card trend-reserved trend-loading"
          }
        >
          {query.isError ? (
            <div className="home-error trend-error" role="alert">
              <p>{formatApiErrorMessage(query.error)}</p>
              <button
                className="btn ghost"
                onClick={() => query.refetch()}
                type="button"
              >
                Tentar de novo
              </button>
            </div>
          ) : (
            <>
              <Skeleton className="trend-skeleton-sum" />
              <Skeleton className="trend-skeleton-chart" />
            </>
          )}
        </section>
      ) : !hasEnough ? (
        <section aria-label="Sem dados suficientes" className="card">
          <div className="empty-chart">
            <div>
              Ainda não há dados suficientes para este período.
              {window.firstDate ? (
                <>
                  <br />
                  <span className="small">
                    {metric.label} tem registros desde{" "}
                    {formatDayMonth(window.firstDate)}.
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </section>
      ) : (
        <>
          <section aria-label="Resumo do período" className="card">
            <div className="sum">
              <div>
                <span className="k">Média no período</span>
                <span className="v">
                  <span className="num">
                    {formatFixed(
                      getPeriodAverage(window.points),
                      metric.decimals,
                    )}
                  </span>
                  <span className="unit">{metric.unit}</span>
                </span>
              </div>
              <div className="r">
                <span className="k">1ª vs última semana</span>
                <span className="chip">
                  <ChipIcon direction={chip.direction} />
                  {chip.text}
                </span>
              </div>
            </div>
          </section>

          <section aria-label="Gráfico" className="card">
            <TrendChart
              end={window.end}
              key={`${metric.key}-${unit}-${period}`}
              metric={metric}
              points={window.points}
              start={window.start}
              weeks={weeks}
            />
            {window.clipped && window.firstDate ? (
              <p className="note-line">
                {metric.label} só tem registros desde{" "}
                {formatDayMonth(window.firstDate)}; períodos maiores mostram o
                mesmo trecho.
              </p>
            ) : null}
          </section>

          <details className="tbl card">
            <summary>Ver médias semanais como tabela</summary>
            <table>
              <thead>
                <tr>
                  <th scope="col">Semana</th>
                  <th scope="col">Média</th>
                  <th scope="col">Dias</th>
                </tr>
              </thead>
              <tbody>
                {[...weeks].reverse().map((week) => (
                  <tr key={week.weekStartDate}>
                    <th scope="row">
                      {formatWeekRange(week.weekStartDate, week.weekEndDate)}
                    </th>
                    <td className="num">
                      {formatFixed(week.average, metric.decimals)} {metric.unit}
                    </td>
                    <td className="num">{week.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </>
  )
}
