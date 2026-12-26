import type { ReactNode } from "react"

import { LoadError } from "@/components/load-error"
import { PendingSyncNote } from "@/components/pending-sync-note"
import { Skeleton } from "@/components/skeleton"
import { Card } from "@/components/ui/card"
import { useLanguage } from "@/hooks/use-language"
import { useUnits } from "@/hooks/use-units"
import { WEEKLY_TARGET_DAYS } from "@/lib/dashboard-summary"
import { formatRowDate, formatWeekRange } from "@/lib/date-format"
import { isMetricShown } from "@/lib/measurement-fields"
import type { MarkedMeasurement, MarkedWeek } from "@/lib/outbox-overlay"
import { toDisplayValueOrNull } from "@/lib/units"
import { cn } from "@/lib/utils"
import {
  FLAG_ICONS,
  PendingMarkIcon,
} from "@/routes/history/components/day-marks"
import { HistoryValue } from "@/routes/history/components/history-value"
import type { HistoryWeeksState } from "@/routes/history/hooks/use-history-weeks"
import {
  getTableColumns,
  shownFlags,
  type HistoryFlag,
  type TableColumn,
} from "@/routes/history/lib/history-columns"
import type { OptionalMeasurementField } from "@contracts/auth"

const MARK_ICON_SIZE = 16

/** Day rows under the averages row while loading: a full week. */
const PLACEHOLDER_DAYS = WEEKLY_TARGET_DAYS

type TableLayout = {
  columns: readonly TableColumn[]
  flags: readonly HistoryFlag[]
  showNotes: boolean
}

const headClass =
  "sticky top-0 z-10 h-control border-b border-border bg-card px-2 text-xs font-medium whitespace-nowrap text-muted-foreground"
const dayCellClass = "border-t border-border"
const notesColumnClass = "w-1/3 pr-4 pl-3 text-left"

function TableHead({ layout }: { layout: TableLayout }) {
  const { t } = useLanguage()

  return (
    <thead>
      <tr>
        <th className={cn(headClass, "pl-4 text-left")} scope="col">
          {t("history.table.day")}
        </th>
        {layout.columns.map((column) => (
          <th
            className={cn(headClass, "text-right")}
            key={column.key}
            scope="col"
          >
            {column.label(t)}
            <small className="block text-xs font-normal">{column.unit}</small>
          </th>
        ))}
        {layout.showNotes ? (
          <th className={cn(headClass, notesColumnClass)} scope="col">
            {t("settings.fields.field.notes")}
          </th>
        ) : null}
      </tr>
    </thead>
  )
}

/** The icons of a day, before its note or, when the account hides notes, after its date. */
function DayMarks({
  flags,
  measurement,
}: {
  flags: readonly HistoryFlag[]
  measurement: MarkedMeasurement
}) {
  const { t } = useLanguage()

  return (
    <>
      {flags
        .filter((flag) => measurement[flag.key])
        .map(({ key, labelKey }) => {
          const Icon = FLAG_ICONS[key]

          return (
            <span
              className="mr-1 inline-block align-middle"
              key={key}
              title={t(labelKey)}
            >
              <Icon aria-hidden size={MARK_ICON_SIZE} />
              <span className="sr-only">{t(labelKey)}</span>
            </span>
          )
        })}
      {measurement.pending ? (
        <PendingMarkIcon
          className="mr-1"
          mark={measurement.pending}
          size={MARK_ICON_SIZE}
        />
      ) : null}
    </>
  )
}

function DayRow({
  layout,
  measurement,
  onOpenDate,
}: {
  layout: TableLayout
  measurement: MarkedMeasurement
  onOpenDate: (date: string) => void
}) {
  const { language } = useLanguage()
  const units = useUnits()
  const marks = <DayMarks flags={layout.flags} measurement={measurement} />

  return (
    // The date's button has no handler of its own: its click, from the keyboard too, bubbles to the row.
    <tr
      className={cn(
        "cursor-pointer transition-colors hover:bg-muted/50 active:bg-muted",
        measurement.pending === "delete" && "opacity-50",
      )}
      data-slot="history-row"
      onClick={() => onOpenDate(measurement.date)}
    >
      <th className={cn(dayCellClass, "text-left font-normal")} scope="row">
        <span className="flex items-center">
          {/* eslint-disable-next-line no-restricted-syntax -- the date of a table row is plain text that opens the day */}
          <button
            className="h-tap grow scroll-mt-control rounded-md pr-2 pl-4 text-left whitespace-nowrap -outline-offset-2"
            type="button"
          >
            {formatRowDate(language, measurement.date)}
          </button>
          {layout.showNotes ? null : (
            <span className="shrink-0 whitespace-nowrap text-muted-foreground">
              {marks}
            </span>
          )}
        </span>
      </th>
      {layout.columns.map((column, index) => (
        <td className={cn(dayCellClass, "px-2 text-right")} key={column.key}>
          <HistoryValue
            bold={index === 0}
            column={{ display: "plain", unit: column.unit }}
            decimals={column.dayDecimals}
            value={toDisplayValueOrNull(
              column.key,
              measurement[column.key],
              units,
            )}
          />
        </td>
      ))}
      {layout.showNotes ? (
        <td
          className={cn(
            dayCellClass,
            notesColumnClass,
            "max-w-0 truncate text-muted-foreground",
          )}
          title={measurement.notes ?? undefined}
        >
          {marks}
          {measurement.notes}
        </td>
      ) : null}
    </tr>
  )
}

/** The tinted row a week starts with; `title` and `average` are skeletons while loading. */
function AveragesRow({
  average,
  layout,
  title,
}: {
  average: (column: TableColumn) => ReactNode
  layout: TableLayout
  title: ReactNode
}) {
  return (
    <tr className="bg-muted font-semibold" data-slot="history-averages">
      <th
        className="h-tap pr-2 pl-4 text-left font-semibold whitespace-nowrap"
        scope="rowgroup"
      >
        {title}
      </th>
      {layout.columns.map((column) => (
        <td className="px-2 text-right" key={column.key}>
          {average(column)}
        </td>
      ))}
      {layout.showNotes ? <td /> : null}
    </tr>
  )
}

function WeekRows({
  layout,
  onOpenDate,
  week,
}: {
  layout: TableLayout
  onOpenDate: (date: string) => void
  week: MarkedWeek
}) {
  const { language, t } = useLanguage()
  const units = useUnits()
  const { averages, measurementCount, weekEndDate, weekStartDate } =
    week.summary

  return (
    <tbody data-slot="history-week">
      <AveragesRow
        average={(column) => (
          <>
            <span className="sr-only">{t("history.average")} </span>
            <HistoryValue
              column={{ display: "plain", unit: column.unit }}
              decimals={column.averageDecimals}
              value={toDisplayValueOrNull(
                column.key,
                averages[column.key],
                units,
              )}
            />
          </>
        )}
        layout={layout}
        title={
          <>
            {formatWeekRange(language, weekStartDate, weekEndDate)}
            <span className="ml-2 font-medium text-muted-foreground">
              <span aria-hidden>
                {measurementCount}/{WEEKLY_TARGET_DAYS}
              </span>
              <span className="sr-only">
                {t("week.recordedDays", {
                  count: measurementCount,
                  total: WEEKLY_TARGET_DAYS,
                })}
              </span>
            </span>
            {week.hasPendingChange ? (
              <PendingSyncNote className="font-medium" />
            ) : null}
          </>
        }
      />
      {week.measurements.map((measurement) => (
        <DayRow
          key={measurement.id}
          layout={layout}
          measurement={measurement}
          onOpenDate={onOpenDate}
        />
      ))}
    </tbody>
  )
}

function PlaceholderRows({ layout }: { layout: TableLayout }) {
  return (
    <tbody>
      <AveragesRow
        average={() => <Skeleton className="ml-auto h-4 w-8 bg-card" />}
        layout={layout}
        title={<Skeleton className="h-4 w-field bg-card" />}
      />
      {Array.from({ length: PLACEHOLDER_DAYS }, (_, index) => (
        <tr data-slot="history-row" key={index}>
          <td className={cn(dayCellClass, "pl-4")}>
            <span className="flex h-tap items-center">
              <Skeleton className="h-4 w-field-sm" />
            </span>
          </td>
          {layout.columns.map((column) => (
            <td className={cn(dayCellClass, "px-2")} key={column.key}>
              <Skeleton className="ml-auto h-4 w-8" />
            </td>
          ))}
          {layout.showNotes ? <td className={dayCellClass} /> : null}
        </tr>
      ))}
    </tbody>
  )
}

/** History on wide screens: every week in one table, with each shown metric and the note in a column. */
export function HistoryTable({
  className,
  enabled,
  onOpenDate,
  onRetry,
  state,
}: {
  className?: string
  enabled: readonly OptionalMeasurementField[]
  onOpenDate: (date: string) => void
  onRetry: () => void
  state: HistoryWeeksState
}) {
  const { t } = useLanguage()
  const units = useUnits()
  const layout: TableLayout = {
    columns: getTableColumns(enabled, units),
    flags: shownFlags(enabled),
    showNotes: isMetricShown(enabled, "notes"),
  }

  return (
    // `overflow-clip` rounds the corners without becoming the scroll container the pinned header would stick to.
    <Card
      className={cn("overflow-clip px-0", className)}
      data-slot="history-table"
      data-width="full"
    >
      <table
        aria-busy={state.status === "loading"}
        aria-label={t("history.title")}
        className="w-full border-separate border-spacing-0 text-sm tabular-nums"
      >
        <TableHead layout={layout} />
        {state.status === "loaded" ? (
          state.weeks.map((week) => (
            <WeekRows
              key={week.summary.weekStartDate}
              layout={layout}
              onOpenDate={onOpenDate}
              week={week}
            />
          ))
        ) : state.message === null ? (
          <PlaceholderRows layout={layout} />
        ) : (
          <tbody>
            <tr>
              <td
                className="h-history-table px-4"
                colSpan={layout.columns.length + (layout.showNotes ? 2 : 1)}
              >
                <LoadError message={state.message} onRetry={onRetry} />
              </td>
            </tr>
          </tbody>
        )}
      </table>
    </Card>
  )
}
