import type { GoalLineSegment } from "@/lib/goal-line"
import type { MetricPoint, WeeklyAverage } from "@/lib/trend-metrics"
import { daysBetween } from "@domain/date"

const EPOCH = "1970-01-01"

/** Turns a day and a value into fractions of the plot area: `slope * n + offset`, so blending two scales gives a scale. */
type Axis = { offset: number; slope: number }
type Scale = { x: Axis; y: Axis }

/** The stretch of days a plot spans: `origin` is its left edge, as a day number. */
export type DaySpan = { origin: number; span: number }

type Datum = { day: number; value: number }

/** A mark placed in fractions of the plot area; outside 0–1 it is off the plot. */
export type ChartMark = Datum & {
  key: string
  /** On its way out: drawn only until the move ends. */
  isLeaving?: true
  opacity: number
  pending?: true
  x: number
  y: number
}

export type ChartFrame = {
  dots: ChartMark[]
  goals: Array<{ id: string; marks: ChartMark[]; opacity: number }>
  line: ChartMark[]
  scale: Scale
  /** What the values measure; the same day keeps its value only within one series. */
  series: string
}

export function toDayNumber(date: string): number {
  return daysBetween(EPOCH, date)
}

/** From the first day on the left edge to the last one on the right edge. */
export function getDaySpan(start: string, end: string): DaySpan {
  return {
    origin: toDayNumber(start),
    span: Math.max(1, daysBetween(start, end)),
  }
}

/** Everything the chart draws for one metric, unit and window, at rest. */
export function getChartFrame({
  axis,
  days,
  goalLine,
  points,
  series,
  start,
  weeks,
}: {
  axis: { max: number; min: number }
  days: DaySpan
  goalLine: GoalLineSegment[]
  points: MetricPoint[]
  series: string
  /** The day the weeks' offsets count from. */
  start: string
  weeks: WeeklyAverage[]
}): ChartFrame {
  const startDay = toDayNumber(start)
  const { origin, span } = days
  const range = axis.max - axis.min
  const scale: Scale = {
    x: { offset: -origin / span, slope: 1 / span },
    y: { offset: -axis.min / range, slope: 1 / range },
  }
  const toMark = (
    key: string,
    offset: number,
    value: number,
    pending?: true,
  ): ChartMark => ({
    day: startDay + offset,
    key,
    opacity: 1,
    pending,
    value,
    x: (startDay + offset - origin) / span,
    y: (value - axis.min) / range,
  })
  const pointMark = ({ date, pending, value }: MetricPoint) =>
    toMark(date, daysBetween(start, date), value, pending)

  return {
    dots: points.map(pointMark),
    goals: goalLine.map((segment) => ({
      id: segment.goalId,
      marks: segment.points.map(pointMark),
      opacity: 1,
    })),
    line: weeks.map((week) =>
      toMark(week.weekStartDate, week.offset, week.average),
    ),
    scale,
    series,
  }
}

/**
 * The chart part of the way from one frame to another. A day in both glides between its two places. Within a series, a day in only one of them
 * moves with the axes, in from or out to the side; across series it has no value to come from, so its dot fades and the line bends to it.
 */
export function blendFrames(
  from: ChartFrame,
  to: ChartFrame,
  progress: number,
): ChartFrame {
  const isSameSeries = from.series === to.series
  const mix = (a: number, b: number) => a + (b - a) * progress
  const mixAxis = (a: Axis, b: Axis): Axis => ({
    offset: mix(a.offset, b.offset),
    slope: mix(a.slope, b.slope),
  })

  function blendMarks(
    before: ChartMark[],
    after: ChartMark[],
    /** The height across series for a day the other frame doesn't have. */
    heightIn: (others: ChartMark[], mark: ChartMark) => number,
  ): ChartMark[] {
    // Marks still leaving from an interrupted move belong to neither frame.
    const staying = before.filter((mark) => !mark.isLeaving)
    const beforeByKey = new Map(staying.map((mark) => [mark.key, mark]))
    const afterKeys = new Set(after.map((mark) => mark.key))
    const outside = (scale: Scale, others: ChartMark[], mark: ChartMark) =>
      isSameSeries
        ? { opacity: 1, ...place(scale, mark) }
        : { opacity: 0, x: place(scale, mark).x, y: heightIn(others, mark) }
    const between = (
      mark: ChartMark,
      a: Pick<ChartMark, "opacity" | "x" | "y">,
      b: Pick<ChartMark, "opacity" | "x" | "y">,
    ): ChartMark => ({
      ...mark,
      opacity: mix(a.opacity, b.opacity),
      x: mix(a.x, b.x),
      y: mix(a.y, b.y),
    })

    const arriving = after.map((mark) =>
      between(
        mark,
        beforeByKey.get(mark.key) ?? outside(from.scale, staying, mark),
        mark,
      ),
    )
    const leaving = staying
      .filter((mark) => !afterKeys.has(mark.key))
      .map(
        (mark): ChartMark => ({
          ...between(mark, mark, outside(to.scale, after, mark)),
          isLeaving: true,
        }),
      )

    return [...leaving, ...arriving].sort((a, b) => a.day - b.day)
  }

  const goalsBefore = new Set(
    isSameSeries ? from.goals.map(({ id }) => id) : [],
  )

  return {
    dots: blendMarks(from.dots, to.dots, (_, mark) => mark.y),
    goals: to.goals.map((goal) =>
      goalsBefore.has(goal.id)
        ? {
            ...goal,
            marks: goal.marks.map((mark) => {
              const start = place(from.scale, mark)

              return {
                ...mark,
                x: mix(start.x, mark.x),
                y: mix(start.y, mark.y),
              }
            }),
          }
        : { ...goal, opacity: progress },
    ),
    line: blendMarks(from.line, to.line, heightOn),
    scale: {
      x: mixAxis(from.scale.x, to.scale.x),
      y: mixAxis(from.scale.y, to.scale.y),
    },
    series: to.series,
  }
}

function place(scale: Scale, { day, value }: Datum) {
  return {
    x: scale.x.slope * day + scale.x.offset,
    y: scale.y.slope * value + scale.y.offset,
  }
}

/** The height of a line on a day, flat past its ends. */
function heightOn(line: ChartMark[], mark: ChartMark): number {
  const next = line.findIndex((item) => item.day >= mark.day)

  if (next <= 0) {
    return line.at(next)?.y ?? mark.y
  }

  const [a, b] = [line[next - 1], line[next]]

  return a.y + ((mark.day - a.day) / (b.day - a.day)) * (b.y - a.y)
}
