import { useLanguage } from "@/hooks/use-language"
import type { Language, OptionalMeasurementField } from "@contracts/auth"
import { useState, type KeyboardEvent } from "react"

import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { MetricIcon } from "@/components/metric-icon"
import { OptionRow } from "@/components/ui/option-row"
import { SelectCaret, selectTriggerClass } from "@/components/ui/select"
import type { TrendPoint } from "@contracts/trends"
import { filterShownMetrics } from "@/lib/measurement-fields"
import { formatPastDate, getTodayIsoDate } from "@/lib/date-format"
import { isEventMetricKey, type EventMetricKey } from "@domain/event-metrics"
import {
  EVENT_METRICS,
  getLastOccurrence,
} from "@/routes/trends/lib/event-bars"
import { formatFixed } from "@/lib/number-format"
import { useUnits } from "@/hooks/use-units"
import type { Units } from "@/lib/units"
import {
  TREND_METRICS,
  getLastValue,
  getTrendMetric,
  type TrendMetricKey,
  type TrendSelection,
  type TrendUnit,
} from "@/routes/trends/lib/trend-metrics"

type TrendMetricSheetProps = {
  enabledFields: readonly OptionalMeasurementField[]
  onSelect: (key: TrendSelection) => void
  selection: TrendSelection
  /** Undefined while the trends are loading; the rows then show no values. */
  points: TrendPoint[] | undefined
  unit: TrendUnit
}

/** Arrows only move focus: choosing a metric closes the sheet, so it stays an explicit Enter, Space or tap. */
function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0

  if (step === 0) {
    return
  }

  event.preventDefault()

  const items = [...event.currentTarget.querySelectorAll("button")]
  const index = items.indexOf(document.activeElement as HTMLButtonElement)

  items[(index + step + items.length) % items.length]?.focus()
}

function formatLastValue(
  language: Language,
  key: TrendMetricKey,
  points: TrendPoint[] | undefined,
  unit: TrendUnit,
  units: Units,
): string {
  const metric = getTrendMetric(key, unit, units)
  const value = points ? getLastValue(points, key, unit, units) : null

  return value === null
    ? "—"
    : `${formatFixed(language, value, metric.decimals)} ${metric.unit}`
}

function formatLastOccurrence(
  language: Language,
  key: EventMetricKey,
  points: TrendPoint[] | undefined,
  today: string,
): string {
  const date = getLastOccurrence(points ?? [], key, today)

  return date === null ? "—" : formatPastDate(language, date, today)
}

/** Full-width button that opens a bottom sheet listing each metric with its last recorded value, or the date it last happened for an event metric. */
export function TrendMetricSheet({
  enabledFields,
  onSelect,
  points,
  selection,
  unit,
}: TrendMetricSheetProps) {
  const { language, t } = useLanguage()
  const units = useUnits()
  const [open, setOpen] = useState(false)
  const today = getTodayIsoDate()
  const items: Array<{ key: TrendSelection; label: string }> = [
    ...[...TREND_METRICS, ...EVENT_METRICS].map(({ key, label }) => ({
      key,
      label: label(t),
    })),
  ]
  const currentLabel =
    items.find((item) => item.key === selection)?.label ?? t("metric.weightKg")

  return (
    <Sheet onOpenChange={setOpen} open={open}>
      <SheetTrigger asChild>
        {/* eslint-disable-next-line no-restricted-syntax -- a sheet trigger that looks like a select, not a button */}
        <button
          aria-haspopup="dialog"
          aria-label={t("trends.sheet.current", { metric: currentLabel })}
          className={selectTriggerClass}
          type="button"
        >
          <span className="flex min-w-0 items-baseline gap-2">
            <MetricIcon metric={selection} />
            {currentLabel}
          </span>
          <SelectCaret />
        </button>
      </SheetTrigger>
      <SheetContent aria-describedby={undefined}>
        <SheetTitle>{t("trends.sheet.title")}</SheetTitle>
        <div
          aria-label={t("trends.sheet.title")}
          className="flex flex-col gap-1"
          onKeyDown={moveFocus}
          role="radiogroup"
        >
          {filterShownMetrics(items, enabledFields).map((item) => {
            const summary = isEventMetricKey(item.key)
              ? formatLastOccurrence(language, item.key, points, today)
              : formatLastValue(language, item.key, points, unit, units)
            const isCurrent = item.key === selection

            return (
              <OptionRow
                icon={<MetricIcon metric={item.key} />}
                key={item.key}
                onClick={() => {
                  onSelect(item.key)
                  setOpen(false)
                }}
                selected={isCurrent}
                tabIndex={isCurrent ? 0 : -1}
                value={summary}
              >
                {item.label}
              </OptionRow>
            )
          })}
        </div>
        <p className="mx-3 text-right text-xs text-muted-foreground">
          {t("trends.sheet.lastRecord")}
        </p>
      </SheetContent>
    </Sheet>
  )
}
