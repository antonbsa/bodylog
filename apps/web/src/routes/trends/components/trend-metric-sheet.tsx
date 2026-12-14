import { useLanguage } from "@/hooks/use-language"
import type { Language, OptionalMeasurementField } from "@contracts/auth"
import { useState, type KeyboardEvent } from "react"
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown"
import { Check } from "@phosphor-icons/react/dist/csr/Check"

import { cn } from "@/lib/utils"
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import type { TrendPoint } from "@contracts/trends"
import { filterShownMetrics } from "@/lib/measurement-fields"
import { JOINT_KEYS } from "@domain/joints"
import { formatFixed } from "@/lib/number-format"
import { useUnits } from "@/hooks/use-units"
import type { Units } from "@/lib/units"
import {
  JOINT_PAIN_SELECTION,
  TREND_METRICS,
  getLastValue,
  getRecordedJoints,
  getTrendMetric,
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
  key: Exclude<TrendSelection, typeof JOINT_PAIN_SELECTION>,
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

/** Full-width button that opens a bottom sheet listing each metric with its last recorded value. */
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
  const recordedJoints = getRecordedJoints(points)
  const items: Array<{ key: TrendSelection; label: string }> = [
    ...TREND_METRICS.map(({ key, label }) => ({
      key: key as TrendSelection,
      label: label(t),
    })),
    ...(recordedJoints.length > 0
      ? [
          {
            key: JOINT_PAIN_SELECTION,
            label: t("metric.jointPain"),
          } as const,
        ]
      : []),
  ]
  const currentLabel =
    items.find((item) => item.key === selection)?.label ?? t("metric.weightKg")

  return (
    <Sheet onOpenChange={setOpen} open={open}>
      <SheetTrigger asChild>
        <button
          aria-haspopup="dialog"
          aria-label={t("trends.sheet.current", { metric: currentLabel })}
          className="flex min-h-control w-full items-center gap-3 rounded-xl border border-border bg-card pr-3 pl-4 text-left text-base font-semibold text-card-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          type="button"
        >
          <span className="flex-1">{currentLabel}</span>
          <CaretDown aria-hidden className="text-muted-foreground" size={22} />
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
            // Joint pain summarizes how many joints have a level instead of one value.
            const summary =
              item.key === JOINT_PAIN_SELECTION
                ? t("trends.sheet.jointCount", {
                    count: recordedJoints.length,
                    total: JOINT_KEYS.length,
                  })
                : formatLastValue(language, item.key, points, unit, units)
            const isCurrent = item.key === selection

            return (
              <button
                aria-checked={isCurrent}
                className={cn(
                  "flex min-h-control items-center gap-3 rounded-md px-3 text-left text-base font-medium text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  isCurrent && "bg-muted",
                )}
                key={item.key}
                onClick={() => {
                  onSelect(item.key)
                  setOpen(false)
                }}
                role="radio"
                tabIndex={isCurrent ? 0 : -1}
                type="button"
              >
                <span className="w-6">
                  {isCurrent ? (
                    <Check aria-hidden size={20} weight="bold" />
                  ) : null}
                </span>
                <span className="flex-1">{item.label}</span>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {summary}
                </span>
              </button>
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
