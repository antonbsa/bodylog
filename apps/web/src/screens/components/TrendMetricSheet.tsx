import { useState } from "react"
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown"
import { Check } from "@phosphor-icons/react/dist/csr/Check"
import { RadioGroup } from "radix-ui"

import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import type { TrendPoint } from "../../../../../types/trends"
import { formatFixed } from "../../utils/number-format"
import {
  TREND_METRICS,
  getLastValue,
  getTrendMetric,
  type TrendMetricKey,
  type TrendUnit,
} from "../../utils/trends"

type TrendMetricSheetProps = {
  metricKey: TrendMetricKey
  onSelect: (key: TrendMetricKey) => void
  /** Undefined while the trends are loading; the rows then show no values. */
  points: TrendPoint[] | undefined
  unit: TrendUnit
}

/** Full-width button that opens a bottom sheet listing each metric with its last recorded value. */
export function TrendMetricSheet({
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
        <RadioGroup.Root
          aria-label="Métrica"
          className="flex flex-col gap-1"
          value={metricKey}
        >
          {TREND_METRICS.map((item) => {
            const metric = getTrendMetric(item.key, unit)
            const value = points ? getLastValue(points, item.key, unit) : null
            const isCurrent = item.key === metricKey

            return (
              <RadioGroup.Item
                className="flex min-h-control items-center gap-3 rounded-md px-3 text-left text-base font-medium text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:bg-muted"
                key={item.key}
                onClick={() => {
                  onSelect(item.key)
                  setOpen(false)
                }}
                value={item.key}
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
              </RadioGroup.Item>
            )
          })}
        </RadioGroup.Root>
        <p className="mx-3 text-right text-xs text-muted-foreground">
          Último registro
        </p>
      </SheetContent>
    </Sheet>
  )
}
