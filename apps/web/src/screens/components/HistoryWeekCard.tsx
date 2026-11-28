import { Note } from "@phosphor-icons/react/dist/csr/Note"

import { WEEKLY_TARGET_DAYS } from "../../utils/dashboard-summary"
import { formatRowDate, formatWeekRange } from "../../utils/date-format"
import type { HistoryView } from "../../utils/history-view"
import { formatFixed } from "../../utils/number-format"
import type { HistoryWeek } from "../../../../../types/history"

const MISSING = "—"
const NOTE_ICON_SIZE = 16

function Cell({
  decimals = 1,
  unit,
  value,
}: {
  decimals?: number
  unit: string
  value: number | null
}) {
  return (
    <span className="n num">
      {value === null ? (
        MISSING
      ) : (
        <>
          {formatFixed(value, decimals)}
          <small>{unit}</small>
        </>
      )}
    </span>
  )
}

type ExtraValues = Pick<
  HistoryWeek["summary"]["averages"],
  "disposition" | "restingMetabolismKcal" | "sleepHours" | "waistCm"
>

/** Second line of the detailed view; a day shows disposition as a whole number, an average with one decimal. */
function ExtraCells({
  dispositionDecimals,
  values,
}: {
  dispositionDecimals: number
  values: ExtraValues
}) {
  return (
    <span className="hsub">
      <Cell decimals={0} unit="kcal" value={values.restingMetabolismKcal} />
      <Cell unit="cm" value={values.waistCm} />
      <Cell unit="h" value={values.sleepHours} />
      <Cell
        decimals={dispositionDecimals}
        unit="/5"
        value={values.disposition}
      />
    </span>
  )
}

/** Pinned "Média" block; it carries the column headings so they stay next to their values while scrolling. */
export function WeekAverages({
  averages,
  view,
}: {
  averages: ExtraValues &
    Pick<
      HistoryWeek["summary"]["averages"],
      "bodyFatPercentage" | "musclePercentage" | "weightKg"
    >
  view: HistoryView
}) {
  return (
    <div className="havg-sticky">
      <div className="havg">
        <div aria-hidden className="hcols hgrid">
          <span />
          <span>Peso</span>
          <span>Gordura</span>
          <span>Músculo</span>
          <span />
          {view === "detailed" ? (
            <span className="hsub">
              <span>Metab.</span>
              <span>Cintura</span>
              <span>Sono</span>
              <span>Disp.</span>
            </span>
          ) : null}
        </div>
        <div className="havg-values hgrid">
          <span className="d">Média</span>
          <Cell unit="kg" value={averages.weightKg} />
          <Cell unit="%" value={averages.bodyFatPercentage} />
          <Cell unit="%" value={averages.musclePercentage} />
          <span />
          {view === "detailed" ? (
            <ExtraCells dispositionDecimals={1} values={averages} />
          ) : null}
        </div>
      </div>
    </div>
  )
}

export function HistoryWeekCard({
  onOpenDate,
  view,
  week,
}: {
  onOpenDate: (date: string) => void
  view: HistoryView
  week: HistoryWeek
}) {
  const { averages, measurementCount, weekEndDate, weekStartDate } =
    week.summary
  const titleId = `history-week-${weekStartDate}`

  return (
    <section aria-labelledby={titleId}>
      <div className="week-title">
        <h2 id={titleId}>{formatWeekRange(weekStartDate, weekEndDate)}</h2>
        <span
          aria-label={`${measurementCount} de ${WEEKLY_TARGET_DAYS} dias registrados`}
          className="num"
        >
          {measurementCount}/{WEEKLY_TARGET_DAYS}
        </span>
      </div>
      <div className="card hlist">
        <WeekAverages averages={averages} view={view} />
        {week.measurements.map((measurement) => (
          <button
            className={
              view === "detailed" ? "hrow hgrid detailed" : "hrow hgrid"
            }
            key={measurement.id}
            onClick={() => onOpenDate(measurement.date)}
            type="button"
          >
            <span className="d num">{formatRowDate(measurement.date)}</span>
            <Cell unit="kg" value={measurement.weightKg} />
            <Cell unit="%" value={measurement.bodyFatPercentage} />
            <Cell unit="%" value={measurement.musclePercentage} />
            <span className="note">
              {measurement.notes ? (
                <>
                  <Note aria-hidden size={NOTE_ICON_SIZE} />
                  <span className="visually-hidden">Com anotação</span>
                </>
              ) : null}
            </span>
            {view === "detailed" ? (
              <ExtraCells dispositionDecimals={0} values={measurement} />
            ) : null}
          </button>
        ))}
      </div>
    </section>
  )
}
