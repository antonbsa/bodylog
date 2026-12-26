import type { MessageKey, Translate } from "@domain/messages"
import { filterShownMetrics, isMetricShown } from "@/lib/measurement-fields"
import { METRIC_CATALOG, withAccountUnits } from "@/lib/metric-catalog"
import type { Units } from "@/lib/units"
import {
  DETAILED_COLUMNS,
  detailedGridColumns,
  simpleGridColumns,
  type DetailedValues,
  type HistoryView,
} from "@/routes/history/lib/history-view"
import type { OptionalMeasurementField } from "@contracts/auth"

/** The flags History marks on a day, in display order. */
const FLAGS = [
  { key: "offProtocol", labelKey: "history.flag.offProtocol" },
  { key: "sick", labelKey: "history.flag.sick" },
] as const

export type HistoryFlag = (typeof FLAGS)[number]

const SIMPLE_OPTIONAL_COLUMNS = [
  { key: "bodyFatPercentage", labelKey: "metric.bodyFatPercentage" },
  { key: "musclePercentage", labelKey: "metric.musclePercentage" },
] as const

/** The day: weekday and date, in one line (simple) or stacked with the flags under it (detailed). */
export type DateColumn = {
  averageLabelClass: string
  flags: readonly HistoryFlag[]
  key: "date"
  layout: "inline" | "stacked"
  rowSkeletonClass: string
  showNotes: boolean
  type: "date"
}

/** One measured value; `display` picks a bare number (unit in the heading) or a number followed by its unit. */
export type ValueColumn = {
  averageDecimals: number
  averageSkeletonClass: string
  boldDay: boolean
  dayDecimals: number
  display: "plain" | "with-unit"
  header: { className: string; showUnit: boolean }
  key: keyof DetailedValues
  label: (t: Translate) => string
  rowSkeletonClass: string
  type: "value"
  unit: string
}

/** Note and flag icons, one slot per marker so they line up across days. */
export type MarkersColumn = {
  flags: readonly HistoryFlag[]
  key: "markers"
  showNotes: boolean
  type: "markers"
}

export type HistoryColumn = DateColumn | MarkersColumn | ValueColumn

/** Everything a view needs to draw its header, average, day rows and skeleton rows. */
export type HistoryLayout = {
  averageInnerPadClass: string
  averagePadClass: string
  averageValuesClass: string
  columns: readonly HistoryColumn[]
  dayRowClass: string
  gapClass: string
  listMinHeightClass: string
  rowPadClass: string
  style: { gridTemplateColumns: string }
  view: HistoryView
}

/** The flags the account shows, in display order. */
export function shownFlags(
  enabled: readonly OptionalMeasurementField[],
): readonly HistoryFlag[] {
  return FLAGS.filter((flag) => isMetricShown(enabled, flag.key))
}

function shownDetailedColumns(
  enabled: readonly OptionalMeasurementField[],
  units: Units,
) {
  return filterShownMetrics(
    DETAILED_COLUMNS.map((column) =>
      withAccountUnits(column.key, column, units),
    ),
    enabled,
  )
}

/** A metric column of the wide table: the detailed view's units and decimals under the metric's full name. */
export type TableColumn = {
  averageDecimals: number
  dayDecimals: number
  key: keyof DetailedValues
  label: (t: Translate) => string
  unit: string
}

export function getTableColumns(
  enabled: readonly OptionalMeasurementField[],
  units: Units,
): TableColumn[] {
  return shownDetailedColumns(enabled, units).map(
    ({ averageDecimals, dayDecimals, key, unit }) => ({
      averageDecimals,
      dayDecimals,
      key,
      // The catalog's name for body fat takes the notes' room in `es`.
      label:
        key === "bodyFatPercentage"
          ? (t) => t("history.table.bodyFatPercentage")
          : METRIC_CATALOG[key].label,
      unit,
    }),
  )
}

function detailedLayout(
  enabled: readonly OptionalMeasurementField[],
  units: Units,
  flags: readonly HistoryFlag[],
): HistoryLayout {
  const values = shownDetailedColumns(enabled, units)

  return {
    averageInnerPadClass: "px-1",
    averagePadClass: "",
    averageValuesClass: "text-xs",
    columns: [
      {
        averageLabelClass: "text-xs",
        flags,
        key: "date",
        layout: "stacked",
        rowSkeletonClass: "h-4 w-full",
        showNotes: isMetricShown(enabled, "notes"),
        type: "date",
      },
      ...values.map(
        (column, index): ValueColumn => ({
          averageDecimals: column.averageDecimals,
          averageSkeletonClass: "h-4 bg-card",
          boldDay: index === 0,
          dayDecimals: column.dayDecimals,
          display: "plain",
          header: {
            className: "text-right font-medium whitespace-nowrap",
            showUnit: true,
          },
          key: column.key,
          label: column.label,
          rowSkeletonClass: "h-4 w-full",
          type: "value",
          unit: column.unit,
        }),
      ),
    ],
    dayRowClass: "text-xs tabular-nums",
    gapClass: "",
    listMinHeightClass: "min-h-history-list-detailed",
    rowPadClass: "px-1",
    style: {
      gridTemplateColumns: detailedGridColumns(
        values.map((column) => column.gridWeight),
        flags.length,
      ),
    },
    view: "detailed",
  }
}

function simpleLayout(
  enabled: readonly OptionalMeasurementField[],
  units: Units,
  flags: readonly HistoryFlag[],
): HistoryLayout {
  const showNotes = isMetricShown(enabled, "notes")
  const optional = filterShownMetrics(SIMPLE_OPTIONAL_COLUMNS, enabled)
  // One slot per shown marker, so icons line up across days.
  const markerCount = Math.max(1, flags.length + (showNotes ? 1 : 0))
  const value = (
    key: keyof DetailedValues,
    labelKey: MessageKey,
    unit: string,
  ): ValueColumn => ({
    averageDecimals: 1,
    averageSkeletonClass: "h-6 bg-card",
    boldDay: false,
    dayDecimals: 1,
    display: "with-unit",
    header: { className: "text-right", showUnit: false },
    key,
    label: (t) => t(labelKey),
    rowSkeletonClass: "h-6 w-full",
    type: "value",
    unit,
  })

  return {
    averageInnerPadClass: "px-2",
    averagePadClass: "px-2",
    averageValuesClass: "",
    columns: [
      {
        averageLabelClass: "text-sm",
        flags,
        key: "date",
        layout: "inline",
        rowSkeletonClass: "h-4 w-1/2",
        showNotes,
        type: "date",
      },
      value("weightKg", "metric.weightKg", units.weight),
      ...optional.map((column) => value(column.key, column.labelKey, "%")),
      { flags, key: "markers", showNotes, type: "markers" },
    ],
    dayRowClass: "",
    gapClass: "gap-x-1",
    listMinHeightClass: "min-h-history-list",
    rowPadClass: "",
    style: {
      gridTemplateColumns: simpleGridColumns(1 + optional.length, markerCount),
    },
    view: "simple",
  }
}

/** The columns the account sees in a view, and the classes and grid that fit them. */
export function getHistoryLayout(
  view: HistoryView,
  enabled: readonly OptionalMeasurementField[],
  units: Units,
): HistoryLayout {
  const flags = shownFlags(enabled)

  return view === "detailed"
    ? detailedLayout(enabled, units, flags)
    : simpleLayout(enabled, units, flags)
}
