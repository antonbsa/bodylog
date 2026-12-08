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
import type { OptionalMeasurementField } from "../../../../../types/auth"
import type { TrendPoint } from "../../../../../types/trends"
import { filterShownMetrics } from "../../utils/measurement-fields"
import { formatFixed } from "../../utils/number-format"
import {
  TREND_METRICS,
  getJointTrendMetrics,
  getLastValue,
  getTrendMetric,
  type TrendMetricKey,
  type TrendUnit,
} from "../../utils/trends"

type TrendMetricSheetProps = {
  enabledFields: readonly OptionalMeasurementField[]
  metricKey: TrendMetricKey
  onSelect: (key: TrendMetricKey) => void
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

/** Full-width button that opens a bottom sheet listing each metric with its last recorded value. */
export function TrendMetricSheet({
  enabledFields,
  metricKey,
  onSelect,
  points,
  unit,
}: TrendMetricSheetProps) {
  const [open, setOpen] = useState(false)
  const current = getTrendMetric(metricKey, unit)

  return (
    <Sheet onOpenChange={setOpen} open={open}>
      <SheetTrigger asChild>
        <button
          aria-haspopup="dialog"
          aria-label={`Métrica: ${current.label}`}
          className="flex min-h-control w-full items-center gap-3 rounded-xl border border-border bg-card pr-3 pl-4 text-left text-base font-semibold text-card-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          type="button"
        >
          <span className="flex-1">{current.label}</span>
          <CaretDown aria-hidden className="text-muted-foreground" size={22} />
        </button>
      </SheetTrigger>
      <SheetContent aria-describedby={undefined}>
        <SheetTitle>Métrica</SheetTitle>
        <div
          aria-label="Métrica"
          className="flex flex-col gap-1"
          onKeyDown={moveFocus}
          role="radiogroup"
        >
          {filterShownMetrics(
            [...TREND_METRICS, ...getJointTrendMetrics(points)],
            enabledFields,
          ).map((item) => {
            const metric = getTrendMetric(item.key, unit)
            const value = points ? getLastValue(points, item.key, unit) : null
            const isCurrent = item.key === metricKey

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
                <span className="flex-1">{metric.label}</span>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {value === null
                    ? "—"
                    : `${formatFixed(value, metric.decimals)} ${metric.unit}`}
                </span>
              </button>
            )
          })}
        </div>
        <p className="mx-3 text-right text-xs text-muted-foreground">
          Último registro
        </p>
      </SheetContent>
    </Sheet>
  )
}
