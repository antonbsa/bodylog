import type { ReactNode } from "react"
import { Note } from "@phosphor-icons/react/dist/csr/Note"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { Skeleton } from "../../components/Skeleton"
import { WEEKLY_TARGET_DAYS } from "../../utils/dashboard-summary"
import { formatRowDate, formatWeekRange } from "../../utils/date-format"
import type { HistoryView } from "../../utils/history-view"
import { formatFixed, formatOneDecimal } from "../../utils/number-format"
import type { HistoryWeek } from "../../../../../types/history"

const MISSING = "—"
const NOTE_ICON_SIZE = 16

const cellClass = "text-right tabular-nums"
const unitClass = "ml-1 text-xs font-normal text-muted-foreground"

function Cell({ unit, value }: { unit: string; value: number | null }) {
  return (
    <span className={cellClass}>
      {value === null ? (
        MISSING
      ) : (
        <>
          {formatOneDecimal(value)}
          <small className={unitClass}>{unit}</small>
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
  bold,
  decimals,
  value,
}: {
  bold?: boolean
  decimals: number
  value: number | null
}) {
  return (
    <span
      className={cn(
        "text-right whitespace-nowrap",
        bold && "font-semibold",
        value === null && "text-muted-foreground",
      )}
    >
      {value === null ? MISSING : formatFixed(value, decimals)}
    </span>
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
  const detailed = view === "detailed"
  const gridClass = detailed
    ? "grid-cols-history-detailed"
    : "grid-cols-history gap-x-1"
  // Pads so the values line up with the day rows below (the rows pad 8px detailed, 16px simple).
  const padClass = detailed ? "" : "px-2"

  return (
    <div
      className={cn("sticky top-0 z-10 rounded-t-xl bg-card py-1", padClass)}
      data-slot="history-average"
    >
      <div
        className={cn("rounded-md bg-muted py-2", detailed ? "px-1" : "px-2")}
      >
        <div
          aria-hidden
          className={cn("grid text-xs text-muted-foreground", gridClass)}
          data-slot="history-columns"
          data-view={view}
        >
          {detailed ? (
            <>
              <span />
              {DETAILED_COLUMNS.map((column) => (
                <span
                  className="text-right font-medium whitespace-nowrap"
                  key={column.key}
                >
                  {column.label}
                  <small className="block text-xs font-normal opacity-80">
                    {column.unit}
                  </small>
                </span>
              ))}
            </>
          ) : (
            <>
              <span />
              <span className="text-right">Peso</span>
              <span className="text-right">Gordura</span>
              <span className="text-right">Músculo</span>
              <span />
            </>
          )}
        </div>
        <div
          className={cn(
            "grid min-h-8 items-center font-semibold",
            gridClass,
            detailed && "text-xs",
          )}
          data-slot="history-average-values"
          data-view={view}
        >
          <span
            className={cn(
              "text-left font-medium text-muted-foreground",
              detailed ? "text-xs" : "text-sm",
            )}
          >
            Média
          </span>
          {detailed
            ? DETAILED_COLUMNS.map((column) =>
                averages ? (
                  <DetailedValue
                    decimals={column.averageDecimals}
                    key={column.key}
                    value={averages[column.key]}
                  />
                ) : (
                  <Skeleton className="h-4 bg-card" key={column.key} />
                ),
              )
            : averages
              ? [
                  <Cell key="w" unit="kg" value={averages.weightKg} />,
                  <Cell key="f" unit="%" value={averages.bodyFatPercentage} />,
                  <Cell key="m" unit="%" value={averages.musclePercentage} />,
                  <span key="n" />,
                ]
              : [
                  <Skeleton className="h-6 bg-card" key="w" />,
                  <Skeleton className="h-6 bg-card" key="f" />,
                  <Skeleton className="h-6 bg-card" key="m" />,
                  <span key="n" />,
                ]}
        </div>
      </div>
    </div>
  )
}

/** Day with the weekday under it; a note shows as a dot, with the label kept for screen readers. */
function DetailedDate({ date, hasNotes }: { date: string; hasNotes: boolean }) {
  const [weekday, dayMonth] = formatRowDate(date).split(" ")

  return (
    <span className="relative text-left text-xs leading-tight font-medium whitespace-nowrap text-foreground">
      {dayMonth}
      <small className="block text-xs font-normal text-muted-foreground">
        {weekday}
        {hasNotes ? (
          <>
            <i
              aria-hidden
              className="ml-1 inline-block size-1 rounded-full bg-muted-foreground"
              data-slot="note-dot"
            />
            <span className="sr-only">Com anotação</span>
          </>
        ) : null}
      </small>
    </span>
  )
}

/** One day: a button that opens it for editing. */
export const rowClass =
  "min-h-control w-full items-center rounded-md px-4 text-left text-base"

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
      <WeekTitle>
        <h2 id={titleId}>{formatWeekRange(weekStartDate, weekEndDate)}</h2>
        <span
          aria-label={`${measurementCount} de ${WEEKLY_TARGET_DAYS} dias registrados`}
          className="font-medium text-muted-foreground tabular-nums"
          data-slot="history-week-count"
        >
          {measurementCount}/{WEEKLY_TARGET_DAYS}
        </span>
      </WeekTitle>
      <Card className="px-0 py-1" data-slot="history-list">
        <WeekAverages averages={averages} view={view} />
        <div className="divide-y divide-border">
          {week.measurements.map((measurement) =>
            view === "detailed" ? (
              <button
                className={cn(
                  rowClass,
                  "grid grid-cols-history-detailed px-1 text-xs tabular-nums",
                )}
                data-slot="history-row"
                data-view="detailed"
                key={measurement.id}
                onClick={() => onOpenDate(measurement.date)}
                type="button"
              >
                <DetailedDate
                  date={measurement.date}
                  hasNotes={Boolean(measurement.notes)}
                />
                {DETAILED_COLUMNS.map((column, index) => (
                  <DetailedValue
                    bold={index === 0}
                    decimals={column.dayDecimals}
                    key={column.key}
                    value={measurement[column.key]}
                  />
                ))}
              </button>
            ) : (
              <button
                className={cn(rowClass, "grid grid-cols-history gap-x-1")}
                data-slot="history-row"
                data-view="simple"
                key={measurement.id}
                onClick={() => onOpenDate(measurement.date)}
                type="button"
              >
                <span className="text-sm text-muted-foreground tabular-nums">
                  {formatRowDate(measurement.date)}
                </span>
                <Cell unit="kg" value={measurement.weightKg} />
                <Cell unit="%" value={measurement.bodyFatPercentage} />
                <Cell unit="%" value={measurement.musclePercentage} />
                <span className="grid place-items-center text-muted-foreground">
                  {measurement.notes ? (
                    <>
                      <Note aria-hidden size={NOTE_ICON_SIZE} />
                      <span className="sr-only">Com anotação</span>
                    </>
                  ) : null}
                </span>
              </button>
            ),
          )}
        </div>
      </Card>
    </section>
  )
}

/** Week range and record count; a fixed height keeps the title from moving when its skeleton is replaced. */
export function WeekTitle({ children }: { children: ReactNode }) {
  return (
    <div
      className="mt-4 mb-2 flex h-6 items-center justify-between text-sm font-semibold"
      data-slot="history-week-title"
    >
      {children}
    </div>
  )
}
