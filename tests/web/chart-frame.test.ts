import { describe, expect, it } from "vitest"

import {
  blendFrames,
  getChartFrame,
  getDaySpan,
  type ChartMark,
} from "@/lib/chart-frame"

const point = (date: string, value: number) => ({ date, value })

function frame(
  series: string,
  start: string,
  end: string,
  points: Array<{ date: string; value: number }>,
  axis = { max: 80, min: 70 },
) {
  return getChartFrame({
    axis,
    days: getDaySpan(start, end),
    goalLine: [],
    points,
    series,
    start,
    weeks: points.map(({ date, value }) => ({
      average: value,
      count: 1,
      offset: Number(date.slice(-2)) - Number(start.slice(-2)),
      weekEndDate: date,
      weekStartDate: date,
    })),
  })
}

const byKey = (marks: ChartMark[], key: string) =>
  marks.find((mark) => mark.key === key)!

const FIRST = "2026-11-01"
const MIDDLE = "2026-11-06"
const LAST = "2026-11-11"

const long = frame("weight", FIRST, LAST, [
  point(FIRST, 80),
  point(MIDDLE, 75),
  point(LAST, 70),
])
const short = frame("weight", MIDDLE, LAST, [
  point(MIDDLE, 75),
  point(LAST, 70),
])

describe("getChartFrame", () => {
  it("places days and values as fractions of the plot", () => {
    expect(long.dots.map(({ x, y }) => [x, y])).toEqual([
      [0, 1],
      [0.5, 0.5],
      [1, 0],
    ])
  })
})

describe("blendFrames", () => {
  it("starts where the old frame is and ends where the new one is", () => {
    const start = blendFrames(long, short, 0)
    const end = blendFrames(long, short, 1)

    expect(byKey(start.dots, MIDDLE).x).toBeCloseTo(0.5)
    expect(byKey(end.dots, MIDDLE).x).toBeCloseTo(0)
    expect(byKey(end.dots, LAST).x).toBeCloseTo(1)
  })

  it("moves a day that leaves the period out to the side", () => {
    const leaving = byKey(blendFrames(long, short, 1).dots, FIRST)

    expect(leaving).toMatchObject({ isLeaving: true, opacity: 1 })
    expect(leaving.x).toBeCloseTo(-1)
  })

  it("brings a day that enters the period in from the side", () => {
    const entering = byKey(blendFrames(short, long, 0).dots, FIRST)

    expect(entering.opacity).toBe(1)
    expect(entering.x).toBeCloseTo(-1)
  })

  it("moves a day to its value in another metric", () => {
    const fat = frame("fat", FIRST, LAST, [point(MIDDLE, 20)], {
      max: 20,
      min: 10,
    })
    const middle = byKey(blendFrames(long, fat, 0.5).dots, MIDDLE)

    expect(middle.y).toBeCloseTo(0.75)
    expect(middle.opacity).toBe(1)
  })

  it("fades a dot the other metric doesn't have, and bends the line to it", () => {
    const fat = frame("fat", FIRST, LAST, [point(FIRST, 20), point(LAST, 10)], {
      max: 20,
      min: 10,
    })
    const start = blendFrames(fat, long, 0)

    expect(byKey(start.dots, MIDDLE).opacity).toBe(0)
    // Halfway along the straight line between the two days it had.
    expect(byKey(start.line, MIDDLE).y).toBeCloseTo(0.5)
    expect(byKey(blendFrames(long, fat, 1).line, MIDDLE).y).toBeCloseTo(0.5)
  })

  it("starts a move that interrupts another from what is on screen", () => {
    const halfway = blendFrames(long, short, 0.5)
    const back = blendFrames(halfway, long, 0)

    expect(byKey(back.dots, MIDDLE).x).toBeCloseTo(
      byKey(halfway.dots, MIDDLE).x,
    )
    // Dropped by the first move, this day comes back in from where it was.
    expect(byKey(back.dots, FIRST).x).toBeCloseTo(byKey(halfway.dots, FIRST).x)
    expect(back.dots).toHaveLength(3)
  })

  it("keeps the marks of a line in day order", () => {
    const days = blendFrames(short, long, 0.3).line.map((mark) => mark.key)

    expect(days).toEqual([FIRST, MIDDLE, LAST])
  })
})
