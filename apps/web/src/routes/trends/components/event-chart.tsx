import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react"

import { EventLegend } from "@/components/event-legend"
import { useHoldToInspect } from "@/hooks/use-hold-to-inspect"
import { useLanguage } from "@/hooks/use-language"
import { getEventTones, SEGMENT_GAP, segmentPath } from "@/lib/event-tones"
import {
  formatAxisDate,
  formatMonthYear,
  formatWeekRange,
} from "@/lib/date-format"
import { useElementWidth } from "@/hooks/use-element-width"
import {
  getDaysAxis,
  type EventBar,
  type EventBars,
  type EventMetric,
} from "@/lib/event-bars"

const HEIGHT = 240
const MARGIN = { bottom: 26, left: 28, right: 8, top: 10 }
const FALLBACK_WIDTH = 326
const BAR_SHARE = 0.7
const MAX_BAR_WIDTH = 40
const MAX_CENTERED_BARS = 5

/** Hand-drawn SVG bars of days with an occurrence, one per week or month, each stacked by level with the strongest at the base. Touching a bar's column shows its numbers. */
export function EventChart({
  data,
  label,
  metric,
  view,
}: {
  data: EventBars
  /** The metric or the joint, for the accessible name. */
  label: string
  metric: EventMetric
  /** Names the metric, joint and period, so a new one fades in and drops the selection. */
  view: string
}) {
  const { language, t } = useLanguage()
  const hostRef = useRef<HTMLDivElement | null>(null)
  const width = useElementWidth(hostRef, FALLBACK_WIDTH)
  const [selection, setSelection] = useState<{
    start: string
    view: string
  } | null>(null)
  const hold = useHoldToInspect(hostRef)
  const { bars, unit } = data
  const axis = getDaysAxis(data)
  const tones = getEventTones(metric.maxLevel)
  const baseline = HEIGHT - MARGIN.bottom
  const slot = (width - MARGIN.left - MARGIN.right) / bars.length
  const barWidth = Math.min(MAX_BAR_WIDTH, slot * BAR_SHARE)
  const slotX = (index: number) => MARGIN.left + index * slot
  const y = (days: number) =>
    baseline - (days / axis.max) * (baseline - MARGIN.top)
  const selectedIndex =
    selection?.view === view
      ? bars.findIndex((bar) => bar.start === selection.start)
      : -1
  const selected = bars.at(selectedIndex)
  const labelStep = Math.max(1, Math.ceil((bars.length - 1) / 3))

  function select(event: ReactPointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const pointerX = (event.clientX - rect.left) * (width / rect.width)
    const index = Math.floor((pointerX - MARGIN.left) / slot)
    const bar = bars[Math.min(bars.length - 1, Math.max(0, index))]

    setSelection({ start: bar.start, view })
  }

  function renderSegments(bar: EventBar, index: number) {
    const x = slotX(index) + (slot - barWidth) / 2
    let below = 0

    return bar.daysByLevel
      .map((days, level) => ({ days, level }))
      .reverse()
      .flatMap(({ days, level }) => {
        if (days === 0) {
          return []
        }

        const gap = below > 0 ? SEGMENT_GAP : 0
        const bottom = y(below) - gap

        below += days

        return [
          <path
            className={tones[level].fill}
            d={segmentPath(x, y(below), bottom, barWidth, below === bar.days)}
            key={level}
          />,
        ]
      })
  }

  return (
    <>
      <div
        aria-live="off"
        className="mb-2 min-h-6 text-sm text-muted-foreground tabular-nums"
        data-testid="event-readout"
      >
        {selectedIndex >= 0 && selected ? (
          <>
            <b className="font-semibold text-foreground">
              {unit === "week"
                ? formatWeekRange(language, selected.start, selected.end)
                : formatMonthYear(language, selected.start)}
            </b>{" "}
            ·{" "}
            {selected.recordedDays === 0
              ? t("trends.events.barEmpty")
              : t("trends.events.barDays", {
                  count: selected.recordedDays,
                  days: selected.days,
                })}
            {metric.maxLevel !== null && selected.highestLevel !== null
              ? ` · ${t("trends.events.upTo", { level: selected.highestLevel, max: metric.maxLevel })}`
              : null}
          </>
        ) : (
          t("trends.chart.hint")
        )}
      </div>

      <div
        className="relative h-chart touch-pan-y select-none touch-callout-none"
        ref={hostRef}
      >
        <svg
          aria-label={t("trends.events.chart", {
            days: data.days,
            metric: label,
          })}
          className="block h-chart w-full animate-in duration-200 select-none fade-in-0 touch-callout-none"
          data-testid="event-chart"
          height={HEIGHT}
          key={view}
          onPointerCancel={hold.end}
          onPointerDown={(event) => {
            hold.start()
            select(event)
          }}
          onPointerMove={select}
          onPointerUp={hold.end}
          role="img"
          viewBox={`0 0 ${width} ${HEIGHT}`}
          width={width}
        >
          {selectedIndex >= 0 ? (
            <rect
              className="fill-muted"
              data-testid="event-marker"
              height={baseline - MARGIN.top}
              width={slot}
              x={slotX(selectedIndex)}
              y={MARGIN.top}
            />
          ) : null}

          {axis.ticks.map((tick) => (
            <g key={tick}>
              <line
                className="stroke-border"
                x1={MARGIN.left}
                x2={width - MARGIN.right}
                y1={y(tick)}
                y2={y(tick)}
              />
              <text
                className="fill-muted-foreground text-xs tabular-nums"
                textAnchor="end"
                x={MARGIN.left - 6}
                y={y(tick) + 4}
              >
                {tick}
              </text>
            </g>
          ))}

          {bars.map((bar, index) => {
            // Narrow columns at the ends would push a centered label out of the chart.
            const isCentered = bars.length <= MAX_CENTERED_BARS
            const anchor =
              !isCentered && index === 0
                ? "start"
                : !isCentered && index === bars.length - 1
                  ? "end"
                  : "middle"
            const offset = { end: slot, middle: slot / 2, start: 0 }[anchor]

            return (
              <g data-days={bar.days} data-testid="event-bar" key={bar.start}>
                {renderSegments(bar, index)}
                {index % labelStep === 0 ? (
                  <text
                    className="fill-muted-foreground text-xs tabular-nums"
                    textAnchor={anchor}
                    x={slotX(index) + offset}
                    y={HEIGHT - 6}
                  >
                    {formatAxisDate(language, bar.start, unit === "month")}
                  </text>
                ) : null}
              </g>
            )
          })}

          <rect
            fill="transparent"
            height={HEIGHT}
            width={width - MARGIN.left}
            x={MARGIN.left}
            y={0}
          />
        </svg>
      </div>

      <EventLegend className="mt-2" metric={metric} />
    </>
  )
}
