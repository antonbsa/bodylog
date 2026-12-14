import type { ReactNode } from "react"
import { useLanguage } from "@/hooks/use-language"
import { Flag } from "@phosphor-icons/react/dist/csr/Flag"
import { Note } from "@phosphor-icons/react/dist/csr/Note"
import { Thermometer } from "@phosphor-icons/react/dist/csr/Thermometer"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { Skeleton } from "@/components/skeleton"
import { WEEKLY_TARGET_DAYS } from "@/lib/dashboard-summary"
import { formatRowDate, formatWeekRange } from "@/lib/date-format"
import {
  DETAILED_COLUMNS,
  detailedGridColumns,
  type DetailedValues,
  simpleGridColumns,
  type HistoryView,
} from "@/routes/history/lib/history-view"
import { filterShownMetrics, isMetricShown } from "@/lib/measurement-fields"
import { formatFixed, formatOneDecimal } from "@/lib/number-format"
import { withAccountUnits } from "@/lib/metric-catalog"
import { useUnits } from "@/hooks/use-units"
import { METRIC_UNITS, toDisplayValueOrNull, type Units } from "@/lib/units"
import type { OptionalMeasurementField } from "@contracts/auth"
import type { HistoryWeek } from "@contracts/history"

const MISSING = "—"
const MARKER_ICON_SIZE = 16
const DETAILED_FLAG_ICON_SIZE = 12

/** The flags History marks on a day, in display order. */
const FLAG_MARKERS = [
  { Icon: Flag, key: "offProtocol", labelKey: "history.flag.offProtocol" },
  { key: "sick", labelKey: "history.flag.sick", Icon: Thermometer },
] as const

type FlagMarker = (typeof FLAG_MARKERS)[number]

const cellClass = "text-right tabular-nums"
const unitClass = "ml-1 text-xs font-normal text-muted-foreground"

function Cell({ unit, value }: { unit: string; value: number | null }) {
  const { language } = useLanguage()
  return (
    <span className={cellClass}>
      {value === null ? (
        MISSING
      ) : (
        <>
          {formatOneDecimal(language, value)}
          <small className={unitClass}>{unit}</small>
        </>
      )}
    </span>
  )
}

const SIMPLE_OPTIONAL_COLUMNS = [
  { key: "bodyFatPercentage", labelKey: "metric.bodyFatPercentage" },
  { key: "musclePercentage", labelKey: "metric.musclePercentage" },
] as const

/** The columns the account sees in each view, with the grid that fits them. */
export function getHistoryColumns(
  enabled: readonly OptionalMeasurementField[],
  units: Units = METRIC_UNITS,
) {
  const detailed = filterShownMetrics(
    DETAILED_COLUMNS.map((column) =>
      withAccountUnits(column.key, column, units),
    ),
    enabled,
  )
  const simple = filterShownMetrics(SIMPLE_OPTIONAL_COLUMNS, enabled)
  const flags = FLAG_MARKERS.filter((flag) => isMetricShown(enabled, flag.key))
  // The last simple column keeps one slot per shown marker, so icons line up across days.
  const markerCount = Math.max(
    1,
    flags.length + (isMetricShown(enabled, "notes") ? 1 : 0),
  )

  return {
    flags,
    detailed,
    detailedStyle: {
      gridTemplateColumns: detailedGridColumns(
        detailed.map((column) => column.gridWeight),
        flags.length,
      ),
    },
    simple,
    simpleStyle: {
      gridTemplateColumns: simpleGridColumns(1 + simple.length, markerCount),
    },
  }
}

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
  const { language } = useLanguage()
  return (
    <span
      className={cn(
        "text-right whitespace-nowrap",
        bold && "font-semibold",
        value === null && "text-muted-foreground",
      )}
    >
      {value === null ? MISSING : formatFixed(language, value, decimals)}
    </span>
  )
}

/** Pinned average block; it carries the column headings so they stay next to their values while scrolling. `averages` null means loading: values become skeletons. */
export function WeekAverages({
  averages,
  enabled,
  view,
}: {
  averages: DetailedValues | null
  enabled: readonly OptionalMeasurementField[]
  view: HistoryView
}) {
  const { t } = useLanguage()
  const detailed = view === "detailed"
  const units = useUnits()
  const columns = getHistoryColumns(enabled, units)
  const gridStyle = detailed ? columns.detailedStyle : columns.simpleStyle
  const gridClass = detailed ? "" : "gap-x-1"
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
          style={gridStyle}
          data-view={view}
        >
          {detailed ? (
            <>
              <span />
              {columns.detailed.map((column) => (
                <span
                  className="text-right font-medium whitespace-nowrap"
                  key={column.key}
                >
                  {column.label(t)}
                  <small className="block text-xs font-normal opacity-80">
                    {column.unit}
                  </small>
                </span>
              ))}
            </>
          ) : (
            <>
              <span />
              <span className="text-right">{t("metric.weightKg")}</span>
              {columns.simple.map((column) => (
                <span className="text-right" key={column.key}>
                  {t(column.labelKey)}
                </span>
              ))}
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
          style={gridStyle}
        >
          <span
            className={cn(
              "text-left font-medium text-muted-foreground",
              detailed ? "text-xs" : "text-sm",
            )}
          >
            {t("history.average")}
          </span>
          {detailed
            ? columns.detailed.map((column) =>
                averages ? (
                  <DetailedValue
                    decimals={column.averageDecimals}
                    key={column.key}
                    value={toDisplayValueOrNull(
                      column.key,
                      averages[column.key],
                      units,
                    )}
                  />
                ) : (
                  <Skeleton className="h-4 bg-card" key={column.key} />
                ),
              )
            : averages
              ? [
                  <Cell
                    key="w"
                    unit={units.weight}
                    value={toDisplayValueOrNull(
                      "weightKg",
                      averages.weightKg,
                      units,
                    )}
                  />,
                  ...columns.simple.map((column) => (
                    <Cell
                      key={column.key}
                      unit="%"
                      value={averages[column.key]}
                    />
                  )),
                  <span key="n" />,
                ]
              : [
                  <Skeleton className="h-6 bg-card" key="w" />,
                  ...columns.simple.map((column) => (
                    <Skeleton className="h-6 bg-card" key={column.key} />
                  )),
                  <span key="n" />,
                ]}
        </div>
      </div>
    </div>
  )
}

/** Day with the weekday under it; a note shows as a dot and a flag as a small icon, with labels kept for screen readers. */
function DetailedDate({
  date,
  flags,
  hasNotes,
}: {
  date: string
  flags: readonly FlagMarker[]
  hasNotes: boolean
}) {
  const { language, t } = useLanguage()
  const [weekday, dayMonth] = formatRowDate(language, date).split(" ")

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
            <span className="sr-only">{t("history.hasNote")}</span>
          </>
        ) : null}
        {flags.map(({ Icon, labelKey }) => (
          <span className="ml-0.5 inline-block align-middle" key={labelKey}>
            <Icon aria-hidden size={DETAILED_FLAG_ICON_SIZE} />
            <span className="sr-only">{t(labelKey)}</span>
          </span>
        ))}
      </small>
    </span>
  )
}

/** One day: a button that opens it for editing. */
export const rowClass =
  "min-h-control w-full items-center rounded-md px-4 text-left text-base"

export function HistoryWeekCard({
  enabled,
  onOpenDate,
  view,
  week,
}: {
  enabled: readonly OptionalMeasurementField[]
  onOpenDate: (date: string) => void
  view: HistoryView
  week: HistoryWeek
}) {
  const { language, t } = useLanguage()
  const units = useUnits()
  const { averages, measurementCount, weekEndDate, weekStartDate } =
    week.summary
  const titleId = `history-week-${weekStartDate}`
  const columns = getHistoryColumns(enabled, units)
  const showNotes = isMetricShown(enabled, "notes")

  return (
    <section aria-labelledby={titleId}>
      <WeekTitle>
        <h2 id={titleId}>
          {formatWeekRange(language, weekStartDate, weekEndDate)}
        </h2>
        <span
          aria-label={t("week.recordedDays", {
            count: measurementCount,
            total: WEEKLY_TARGET_DAYS,
          })}
          className="font-medium text-muted-foreground tabular-nums"
          data-slot="history-week-count"
        >
          {measurementCount}/{WEEKLY_TARGET_DAYS}
        </span>
      </WeekTitle>
      <Card className="px-0 py-1" data-slot="history-list">
        <WeekAverages averages={averages} enabled={enabled} view={view} />
        <div className="divide-y divide-border">
          {week.measurements.map((measurement) =>
            view === "detailed" ? (
              <button
                className={cn(rowClass, "grid px-1 text-xs tabular-nums")}
                data-slot="history-row"
                data-view="detailed"
                key={measurement.id}
                onClick={() => onOpenDate(measurement.date)}
                style={columns.detailedStyle}
                type="button"
              >
                <DetailedDate
                  date={measurement.date}
                  flags={columns.flags.filter((flag) => measurement[flag.key])}
                  hasNotes={showNotes && Boolean(measurement.notes)}
                />
                {columns.detailed.map((column, index) => (
                  <DetailedValue
                    bold={index === 0}
                    decimals={column.dayDecimals}
                    key={column.key}
                    value={toDisplayValueOrNull(
                      column.key,
                      measurement[column.key],
                      units,
                    )}
                  />
                ))}
              </button>
            ) : (
              <button
                className={cn(rowClass, "grid gap-x-1")}
                data-slot="history-row"
                data-view="simple"
                key={measurement.id}
                onClick={() => onOpenDate(measurement.date)}
                style={columns.simpleStyle}
                type="button"
              >
                <span className="text-sm text-muted-foreground tabular-nums">
                  {formatRowDate(language, measurement.date)}
                </span>
                <Cell
                  unit={units.weight}
                  value={toDisplayValueOrNull(
                    "weightKg",
                    measurement.weightKg,
                    units,
                  )}
                />
                {columns.simple.map((column) => (
                  <Cell
                    key={column.key}
                    unit="%"
                    value={measurement[column.key]}
                  />
                ))}
                <span className="flex items-center justify-end text-muted-foreground">
                  {showNotes ? (
                    <span className="grid size-4.5 place-items-center">
                      {measurement.notes ? (
                        <>
                          <Note aria-hidden size={MARKER_ICON_SIZE} />
                          <span className="sr-only">
                            {t("history.hasNote")}
                          </span>
                        </>
                      ) : null}
                    </span>
                  ) : null}
                  {columns.flags.map(({ Icon, key, labelKey }) => (
                    <span
                      className="grid size-4.5 place-items-center"
                      key={key}
                    >
                      {measurement[key] ? (
                        <>
                          <Icon aria-hidden size={MARKER_ICON_SIZE} />
                          <span className="sr-only">{t(labelKey)}</span>
                        </>
                      ) : null}
                    </span>
                  ))}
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
