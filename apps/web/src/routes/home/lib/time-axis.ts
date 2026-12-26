import { addDays, daysBetween } from "@domain/date"
import { getWeekRange } from "@domain/week-range"
import { getBarRange, getBarUnit, type BarUnit } from "@/lib/event-bars"
import { toDayNumber, type DaySpan } from "@/lib/chart-frame"
import { getPeriodStart, type TrendPeriod } from "@/lib/trend-metrics"

/** The time axis every chart of the wide Home shares. */
export type TimeAxis = {
  barUnit: BarUnit
  /** True when the account's first record is later than the period's start. */
  clipped: boolean
  /** The Sunday of the current week. */
  end: string
  /** The first day of the week or month `windowStart` is in, so the first bar is whole. */
  start: string
  today: string
  /** Where the period itself starts. */
  windowStart: string
}

export function getTimeAxis(
  firstRecord: string | null,
  period: TrendPeriod,
  today: string,
): TimeAxis {
  const { clipped, start: windowStart } = getPeriodStart(
    firstRecord,
    period,
    today,
  )
  const barUnit = getBarUnit(windowStart, today)

  return {
    barUnit,
    clipped,
    end: getWeekRange(today).weekEndDate,
    start: getBarRange(barUnit, windowStart).start,
    today,
    windowStart,
  }
}

/** Where a day starts, as a fraction of the axis; outside 0–1 it is off the axis. */
export function dayStart({ end, start }: TimeAxis, date: string): number {
  return daysBetween(start, date) / (daysBetween(start, end) + 1)
}

/** The middle of the day `offset` days after `date`, as a fraction of the axis; a weekly average has a fractional offset. */
export function dayCenter(axis: TimeAxis, date: string, offset = 0): number {
  const { end, start } = axis

  return dayStart(axis, date) + (offset + 0.5) / (daysBetween(start, end) + 1)
}

/** The axis for a chart that blends its marks: like `dayCenter`, a day is placed at its middle. */
export function getAxisDays({ end, start }: TimeAxis): DaySpan {
  return {
    origin: toDayNumber(start) - 0.5,
    span: daysBetween(start, end) + 1,
  }
}

/** The recorded day nearest to a fraction of the axis; null without any. */
export function nearestDay(
  dates: readonly string[],
  axis: TimeAxis,
  fraction: number,
): string | null {
  let nearest: string | null = null

  for (const date of dates) {
    if (
      nearest === null ||
      Math.abs(dayCenter(axis, date) - fraction) <
        Math.abs(dayCenter(axis, nearest) - fraction)
    ) {
      nearest = date
    }
  }

  return nearest
}

const LABEL_COUNT = 5

/** Evenly spaced dates to label, from the start of the axis to today. */
export function getAxisDates({ start, today }: TimeAxis): string[] {
  const span = daysBetween(start, today)

  return [
    ...new Set(
      Array.from({ length: LABEL_COUNT }, (_, index) =>
        addDays(start, Math.round((span * index) / (LABEL_COUNT - 1))),
      ),
    ),
  ]
}
