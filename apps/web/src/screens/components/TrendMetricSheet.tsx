import { useState } from "react"
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown"
import { Check } from "@phosphor-icons/react/dist/csr/Check"
import { Dialog } from "@radix-ui/themes"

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
    <Dialog.Root onOpenChange={setOpen} open={open}>
      <Dialog.Trigger>
        <button
          aria-haspopup="dialog"
          aria-label={`Métrica: ${current.label}`}
          className="metric-pick"
          type="button"
        >
          <span className="lbl">{current.label}</span>
          <CaretDown aria-hidden className="ic" size={22} />
        </button>
      </Dialog.Trigger>
      <Dialog.Content aria-describedby={undefined} className="metric-sheet">
        <Dialog.Title className="metric-sheet-title">Métrica</Dialog.Title>
        <div aria-label="Métrica" className="mlist" role="radiogroup">
          {TREND_METRICS.map((item) => {
            const metric = getTrendMetric(item.key, unit)
            const value = points ? getLastValue(points, item.key, unit) : null
            const isCurrent = item.key === metricKey

            return (
              <button
                aria-checked={isCurrent}
                key={item.key}
                onClick={() => {
                  onSelect(item.key)
                  setOpen(false)
                }}
                role="radio"
                type="button"
              >
                <span className="ck">
                  {isCurrent ? (
                    <Check aria-hidden size={20} weight="bold" />
                  ) : null}
                </span>
                <span className="lbl">{metric.label}</span>
                <span className="val num">
                  {value === null
                    ? "—"
                    : `${formatFixed(value, metric.decimals)} ${metric.unit}`}
                </span>
              </button>
            )
          })}
        </div>
        <p className="mlist-caption">Último registro</p>
      </Dialog.Content>
    </Dialog.Root>
  )
}
