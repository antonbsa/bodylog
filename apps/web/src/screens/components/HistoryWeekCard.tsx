import { Note } from "@phosphor-icons/react/dist/csr/Note"

import { Skeleton } from "../../components/Skeleton"
import { WEEKLY_TARGET_DAYS } from "../../utils/dashboard-summary"
import { formatRowDate, formatWeekRange } from "../../utils/date-format"
import type { HistoryView } from "../../utils/history-view"
import { formatFixed, formatOneDecimal } from "../../utils/number-format"
import type { HistoryWeek } from "../../../../../types/history"

const MISSING = "—"
const NOTE_ICON_SIZE = 16

function Cell({ unit, value }: { unit: string; value: number | null }) {
  return (
    <span className="n num">
      {value === null ? (
        MISSING
      ) : (
        <>
          {formatOneDecimal(value)}
          <small>{unit}</small>
        </>
      )}
    </span>
  )
}

type Averages = HistoryWeek["summary"]["averages"]
type DetailedValues = Pick<
  Averages,
  | "bodyFatPercentage"
  | "disposition"
  | "musclePercentage"
  | "restingMetabolismKcal"
  | "sleepHours"
  | "waistCm"
  | "weightKg"
>

/** Detailed view columns: heading, unit shown under it, and decimals for a day and for a week average. */
export const DETAILED_COLUMNS: Array<{
  averageDecimals: number
  dayDecimals: number
  key: keyof DetailedValues
  label: string
  unit: string
}> = [
  {
    averageDecimals: 1,
    dayDecimals: 1,
    key: "weightKg",
    label: "Peso",
    unit: "kg",
  },
  {
    averageDecimals: 1,
    dayDecimals: 1,
    key: "bodyFatPercentage",
    label: "Gord.",
    unit: "%",
  },
  {
    averageDecimals: 1,
    dayDecimals: 1,
    key: "musclePercentage",
    label: "Músc.",
    unit: "%",
  },
  {
    averageDecimals: 1,
    dayDecimals: 1,
    key: "waistCm",
    label: "Cint.",
    unit: "cm",
  },
  {
    averageDecimals: 0,
    dayDecimals: 0,
    key: "restingMetabolismKcal",
    label: "Metab.",
    unit: "kcal",
  },
  {
    averageDecimals: 1,
    dayDecimals: 1,
    key: "sleepHours",
    label: "Sono",
    unit: "h",
  },
  {
    averageDecimals: 1,
    dayDecimals: 0,
    key: "disposition",
    label: "Disp.",
    unit: "1–5",
  },
]

/** One detailed value; the unit lives in the column heading. */
function DetailedValue({
  decimals,
  value,
}: {
  decimals: number
  value: number | null
}) {
  return value === null ? (
    <span className="gap">{MISSING}</span>
  ) : (
    <span>{formatFixed(value, decimals)}</span>
  )
}

/** Pinned "Média" block; it carries the column headings so they stay next to their values while scrolling. `averages` null means loading: values become skeletons. */
export function WeekAverages({
  averages,
  view,
}: {
  averages: DetailedValues | null
  view: HistoryView
}) {
  if (view === "detailed") {
    return (
      <div className="havg-sticky">
        <div className="havg detailed">
          <div aria-hidden className="hcols htable">
            <span />
            {DETAILED_COLUMNS.map((column) => (
              <span key={column.key}>
                {column.label}
                <small>{column.unit}</small>
              </span>
            ))}
          </div>
          <div className="havg-values htable">
            <span className="d">Média</span>
            {DETAILED_COLUMNS.map((column) =>
              averages ? (
                <DetailedValue
                  decimals={column.averageDecimals}
                  key={column.key}
                  value={averages[column.key]}
                />
              ) : (
                <Skeleton className="skel-hcell" key={column.key} />
              ),
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="havg-sticky">
      <div className="havg">
        <div aria-hidden className="hcols hgrid">
          <span />
          <span>Peso</span>
          <span>Gordura</span>
          <span>Músculo</span>
          <span />
        </div>
        <div className="havg-values hgrid">
          <span className="d">Média</span>
          {averages ? (
            <>
              <Cell unit="kg" value={averages.weightKg} />
              <Cell unit="%" value={averages.bodyFatPercentage} />
              <Cell unit="%" value={averages.musclePercentage} />
            </>
          ) : (
            <>
              <Skeleton className="skel-hcell" />
              <Skeleton className="skel-hcell" />
              <Skeleton className="skel-hcell" />
            </>
          )}
          <span />
        </div>
      </div>
    </div>
  )
}

/** Day with the weekday under it; a note shows as a dot, with the label kept for screen readers. */
function DetailedDate({ date, hasNotes }: { date: string; hasNotes: boolean }) {
  const [weekday, dayMonth] = formatRowDate(date).split(" ")

  return (
    <span className="d">
      {dayMonth}
      <small>
        {weekday}
        {hasNotes ? (
          <>
            <i aria-hidden className="note-dot" />
            <span className="visually-hidden">Com anotação</span>
          </>
        ) : null}
      </small>
    </span>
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
      <div
        className={view === "detailed" ? "card hlist detailed" : "card hlist"}
      >
        <WeekAverages averages={averages} view={view} />
        {week.measurements.map((measurement) =>
          view === "detailed" ? (
            <button
              className="hrow htable"
              key={measurement.id}
              onClick={() => onOpenDate(measurement.date)}
              type="button"
            >
              <DetailedDate
                date={measurement.date}
                hasNotes={Boolean(measurement.notes)}
              />
              {DETAILED_COLUMNS.map((column) => (
                <DetailedValue
                  decimals={column.dayDecimals}
                  key={column.key}
                  value={measurement[column.key]}
                />
              ))}
            </button>
          ) : (
            <button
              className="hrow hgrid"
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
            </button>
          ),
        )}
      </div>
    </section>
  )
}
