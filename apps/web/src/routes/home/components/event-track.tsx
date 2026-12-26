import { useMemo, useState } from "react"

import { EventLegend } from "@/components/event-legend"
import { useLanguage } from "@/hooks/use-language"
import { formatPastDate } from "@/lib/date-format"
import {
  ALL_JOINTS,
  getEventBarsFrom,
  getEventSeriesKey,
  getLastOccurrence,
  type EventMetric,
} from "@/lib/event-bars"
import type { MarkedTrendPoint } from "@/lib/outbox-overlay"
import { getRecordedJoints, type TrendPeriod } from "@/lib/trend-metrics"
import { getEventTable } from "@/lib/trend-tables"
import { cn } from "@/lib/utils"
import { EventTrackChart } from "@/routes/home/components/event-track-chart"
import {
  TrackFacts,
  TrackMessage,
  TrackName,
  TrackRow,
  trackSwapClass,
} from "@/routes/home/components/track-row"
import { getPeriodName } from "@/routes/home/lib/period-change"
import type { TimeAxis } from "@/routes/home/lib/time-axis"
import type { TrackMode } from "@/routes/home/lib/track-geometry"
import {
  getEventReadout,
  getEventRowLabel,
  getWeekJoints,
  getWeekOccurrences,
  type JointChoice,
} from "@/routes/home/lib/week-events"
import type { JointKey } from "@contracts/measurements"
import { getPreviousWeekRange, getWeekRange } from "@domain/week-range"

/** Joints named on the chart for a day; the slider's text names them all. */
const MAX_CHART_JOINTS = 2

/** A metric read by the days it happened (ADR 0073): this week's against the last, and its bars over the period. */
export function EventTrack({
  axis,
  chartWidth,
  date,
  metric,
  mode,
  onToggle,
  period,
  points,
}: {
  axis: TimeAxis
  chartWidth: number
  /** The day pointed at. */
  date: string | null
  metric: EventMetric
  mode: TrackMode
  onToggle: () => void
  period: TrendPeriod
  points: MarkedTrendPoint[]
}) {
  const { language, t } = useLanguage()
  const [pickedJoint, setJoint] = useState<JointChoice>(ALL_JOINTS)
  const { key, maxLevel } = metric
  const recordedJoints = getRecordedJoints(points)
  // Only the expanded row narrows to a joint; one whose records are gone falls back to all of them.
  const joint =
    mode === "open" &&
    pickedJoint !== ALL_JOINTS &&
    recordedJoints.includes(pickedJoint)
      ? pickedJoint
      : ALL_JOINTS
  const seriesKey = getEventSeriesKey(key, joint)
  const data = useMemo(
    () =>
      getEventBarsFrom(points, metric, seriesKey, axis.windowStart, axis.today),
    [axis, metric, points, seriesKey],
  )
  const lastOccurrence = getLastOccurrence(points, seriesKey, axis.today)
  const { weekStartDate } = getWeekRange(axis.today)
  const week = getWeekOccurrences(points, seriesKey, weekStartDate)
  const previousWeek = getWeekOccurrences(
    points,
    seriesKey,
    getPreviousWeekRange(weekStartDate).weekStartDate,
  )
  const pointed =
    date === null ? undefined : points.find((point) => point.date === date)
  const fullLabel =
    joint === ALL_JOINTS
      ? metric.label(t)
      : t("metric.jointPainOf", { joint: t(`joint.${joint}`) })
  const shortLabel = getEventRowLabel(language, metric)
  const lastWeek = t("home.week.lastWeek", { days: previousWeek.days })
  const daysUnit = (
    <span className="ml-1 text-xs font-medium tracking-normal text-muted-foreground">
      {t("home.week.days", { count: week.days })}
      {key === "jointPain" && week.highestLevel !== null
        ? ` · ${t("trends.events.upTo", { level: week.highestLevel, max: maxLevel ?? 0 })}`
        : null}
    </span>
  )
  const weekJoints =
    key === "jointPain" ? getWeekJoints(points, weekStartDate) : []

  function toggle() {
    setJoint(ALL_JOINTS)
    onToggle()
  }

  function renderSummary() {
    if (mode === "dim") {
      return (
        <span className="flex w-full items-baseline justify-between pr-4">
          <TrackName icon={key} label={shortLabel} withCaret={false} />
          <span
            className={cn(
              "text-sm font-semibold whitespace-nowrap tabular-nums",
              trackSwapClass,
            )}
            key={mode}
          >
            {week.days}
            {daysUnit}
          </span>
        </span>
      )
    }

    return (
      <span className="w-full pr-2">
        <TrackName icon={key} label={shortLabel} />
        <span
          className={cn(
            "flex items-baseline justify-between gap-2 whitespace-nowrap tabular-nums",
            trackSwapClass,
          )}
          key={mode}
        >
          <span className="text-xl font-semibold">
            {week.days}
            {daysUnit}
          </span>
          <span className="text-xs text-muted-foreground">{lastWeek}</span>
        </span>
        {weekJoints.length > 0 ? (
          <span
            className={cn(
              "block truncate text-xs text-muted-foreground",
              trackSwapClass,
            )}
            data-slot="week-joints"
          >
            {weekJoints.map((item) => t(`joint.${item}`)).join(", ")}
          </span>
        ) : null}
      </span>
    )
  }

  return (
    <TrackRow
      chart={
        lastOccurrence === null ? (
          <TrackMessage>{t("trends.events.never")}</TrackMessage>
        ) : (
          <EventTrackChart
            axis={axis}
            data={data}
            day={
              pointed
                ? {
                    date: pointed.date,
                    text: getEventReadout(
                      language,
                      pointed,
                      key,
                      joint,
                      MAX_CHART_JOINTS,
                    ),
                  }
                : null
            }
            label={fullLabel}
            metric={metric}
            mode={mode}
            width={chartWidth}
          />
        )
      }
      details={
        <>
          <span className="text-3xl font-semibold tracking-tight whitespace-nowrap tabular-nums">
            {week.days}
            {daysUnit}
          </span>
          <span className="mt-1 text-xs text-muted-foreground tabular-nums">
            {lastWeek}
          </span>
          {lastOccurrence === null ? null : (
            <TrackFacts
              facts={[
                {
                  label: getPeriodName(
                    language,
                    period,
                    { clipped: axis.clipped, start: axis.windowStart },
                    axis.today,
                  ),
                  note: t("trends.events.ofRecorded", {
                    count: data.recordedDays,
                  }),
                  value: String(data.days),
                },
                {
                  label: t("home.tracks.events.last"),
                  value: formatPastDate(language, lastOccurrence, axis.today),
                },
              ]}
            />
          )}
        </>
      }
      footer={
        lastOccurrence === null || maxLevel === null ? null : (
          <div className="flex items-center justify-between gap-4 px-4 pt-2 pb-4">
            {key === "jointPain" ? (
              <JointChoices
                axis={axis}
                joint={joint}
                joints={recordedJoints}
                metric={metric}
                onChange={setJoint}
                points={points}
              />
            ) : (
              <span />
            )}
            <EventLegend className="shrink-0" metric={metric} />
          </div>
        )
      }
      icon={key}
      isTall={weekJoints.length > 0}
      label={metric.label(t)}
      mode={mode}
      onToggle={toggle}
      summary={renderSummary()}
      table={
        lastOccurrence === null
          ? null
          : {
              content: getEventTable(language, metric, data),
              title: t("home.tracks.eventTable"),
            }
      }
    />
  )
}

/** Every joint ever recorded, with its days in the period. */
function JointChoices({
  axis,
  joint,
  joints,
  metric,
  onChange,
  points,
}: {
  axis: TimeAxis
  joint: JointChoice
  joints: readonly JointKey[]
  metric: EventMetric
  onChange: (joint: JointChoice) => void
  points: MarkedTrendPoint[]
}) {
  const { t } = useLanguage()
  const choices = useMemo(
    () =>
      ([ALL_JOINTS, ...joints] satisfies JointChoice[]).map(
        (item: JointChoice) => ({
          days: getEventBarsFrom(
            points,
            metric,
            getEventSeriesKey(metric.key, item),
            axis.windowStart,
            axis.today,
          ).days,
          item,
        }),
      ),
    [axis, joints, metric, points],
  )

  return (
    <div
      aria-label={t("trends.joint")}
      className="flex flex-wrap gap-2"
      role="group"
    >
      {choices.map(({ days, item }) => (
        // eslint-disable-next-line no-restricted-syntax -- a filter chip in a wrapping row, smaller than the shared buttons
        <button
          aria-pressed={item === joint}
          className={cn(
            "min-h-tap rounded-md px-3 text-sm font-medium transition outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-98",
            item === joint
              ? "bg-primary text-primary-foreground active:bg-primary/80"
              : "bg-muted text-muted-foreground hover:text-foreground active:bg-border",
          )}
          key={item}
          onClick={() => onChange(item)}
          type="button"
        >
          {t(item === ALL_JOINTS ? "trends.allJoints" : `joint.${item}`)}{" "}
          <span className="font-bold tabular-nums">{days}</span>
        </button>
      ))}
    </div>
  )
}
