import { getMonthRange, parseIsoDate } from "@/lib/date-format"
import type { MarkedTrendPoint } from "@/lib/outbox-overlay"
import {
  getNiceStep,
  type TrendPeriod,
} from "@/routes/trends/lib/trend-metrics"
import type { JointKey } from "@contracts/measurements"
import { addDays, daysBetween } from "@domain/date"
import {
  EVENT_METRIC_KEYS,
  occurrenceLevel,
  type EventMetricKey,
} from "@domain/event-metrics"
import { JOINT_PAIN_LIMIT, jointMetricKey } from "@domain/joints"
import { MEASUREMENT_LIMITS } from "@domain/measurement"
import type { MessageKey, Translate } from "@domain/messages"
import { getWeekRange } from "@domain/week-range"

/** An event metric, or one joint's pain. */
export type EventSeriesKey = Parameters<typeof occurrenceLevel>[1]

export const ALL_JOINTS = "all"

/** What an event selection counts; the joint only matters for joint pain. */
export function getEventSeriesKey(
  metric: EventMetricKey,
  joint: JointKey | typeof ALL_JOINTS,
): EventSeriesKey {
  return metric === "jointPain" && joint !== ALL_JOINTS
    ? jointMetricKey(joint)
    : metric
}

export type EventMetric = {
  key: EventMetricKey
  label: (t: Translate) => string
  /** The highest level; null for a flag, which has none. */
  maxLevel: number | null
}

const MAX_LEVELS: Record<EventMetricKey, number | null> = {
  alcohol: MEASUREMENT_LIMITS.alcohol.max,
  jointPain: JOINT_PAIN_LIMIT.max,
  offProtocol: null,
  sick: null,
}

export const EVENT_METRICS: EventMetric[] = EVENT_METRIC_KEYS.map((key) => ({
  key,
  label: (t) => t(`settings.fields.field.${key}` satisfies MessageKey),
  maxLevel: MAX_LEVELS[key],
}))

export function getEventMetric(key: EventMetricKey): EventMetric {
  return EVENT_METRICS[EVENT_METRIC_KEYS.indexOf(key)]
}

/** The latest date up to `today` with an occurrence; null when it never occurred. */
export function getLastOccurrence(
  points: MarkedTrendPoint[],
  key: EventSeriesKey,
  today: string,
): string | null {
  return (
    points
      .filter(
        (point) => point.date <= today && occurrenceLevel(point, key) !== null,
      )
      .at(-1)?.date ?? null
  )
}

/** Longer windows are drawn by month. */
const MAX_WEEKLY_DAYS = 182

export type EventBar = {
  /** Days with an occurrence. */
  days: number
  /** The days by level, the lowest level first; a flag has a single entry. */
  daysByLevel: number[]
  end: string
  /** Null without an occurrence. */
  highestLevel: number | null
  recordedDays: number
  start: string
}

export type EventBars = {
  bars: EventBar[]
  days: number
  /** Whether a change waiting to sync falls in the bars. */
  hasPending: boolean
  recordedDays: number
  unit: "month" | "week"
}

function getWindowStart(
  points: MarkedTrendPoint[],
  key: EventSeriesKey,
  period: TrendPeriod,
  today: string,
): string {
  if (period === "all") {
    return (
      points.find((point) => occurrenceLevel(point, key) !== null)?.date ??
      today
    )
  }

  const start = addDays(today, -(Number(period) - 1))
  const firstRecord = points[0]?.date ?? today

  return firstRecord > start ? firstRecord : start
}

/** One bar per week or month from the period's start, moved back so the first bar is whole, up to `today`; `points` are oldest first. */
export function getEventBars(
  points: MarkedTrendPoint[],
  metric: EventMetric,
  key: EventSeriesKey,
  period: TrendPeriod,
  today: string,
): EventBars {
  const past = points.filter((point) => point.date <= today)
  const windowStart = getWindowStart(past, key, period, today)
  const unit =
    daysBetween(windowStart, today) + 1 > MAX_WEEKLY_DAYS ? "month" : "week"
  const rangeOf = (date: string) => {
    if (unit === "month") {
      const { from, to } = getMonthRange(parseIsoDate(date))

      return { end: to, start: from }
    }

    const { weekEndDate, weekStartDate } = getWeekRange(date)

    return { end: weekEndDate, start: weekStartDate }
  }
  const bars: EventBar[] = []

  for (
    let range = rangeOf(windowStart);
    range.start <= today;
    range = rangeOf(addDays(range.end, 1))
  ) {
    bars.push({
      ...range,
      days: 0,
      daysByLevel: Array.from({ length: metric.maxLevel ?? 1 }, () => 0),
      highestLevel: null,
      recordedDays: 0,
    })
  }

  const barByStart = new Map(bars.map((bar) => [bar.start, bar]))
  let hasPending = false

  for (const point of past) {
    const bar = barByStart.get(rangeOf(point.date).start)

    if (!bar) {
      continue
    }

    const level = occurrenceLevel(point, key)

    bar.recordedDays += 1
    hasPending ||= point.pending === true

    if (level !== null) {
      bar.days += 1
      bar.daysByLevel[level - 1] += 1
      bar.highestLevel = Math.max(bar.highestLevel ?? 0, level)
    }
  }

  return {
    bars,
    days: bars.reduce((sum, bar) => sum + bar.days, 0),
    hasPending,
    recordedDays: bars.reduce((sum, bar) => sum + bar.recordedDays, 0),
    unit,
  }
}

/** The day-count axis from 0: always up to 7 for weeks, so periods and metrics compare; up to the highest month for months. */
export function getDaysAxis({ bars, unit }: EventBars): {
  max: number
  ticks: number[]
} {
  const highest =
    unit === "week" ? 7 : Math.max(1, ...bars.map((bar) => bar.days))
  const step = unit === "week" ? 1 : Math.max(1, getNiceStep(highest / 4))
  const max = Math.ceil(highest / step) * step

  return {
    max,
    ticks: Array.from({ length: max / step + 1 }, (_, index) => index * step),
  }
}
