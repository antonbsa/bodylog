import { describe, expect, it } from "vitest"

import { translatorFor } from "../../domain/messages"
import { DEFAULT_MEASUREMENT_FIELDS } from "../../domain/measurement-fields"
import { filterShownMetrics } from "../../apps/web/src/lib/measurement-fields"
import {
  WEEKLY_METRICS,
  getVariationChip,
  getWeekDays,
  getWeeklyEventRows,
} from "../../apps/web/src/lib/dashboard-summary"
import type { WeekEventDays, WeekSummary } from "../../contracts/dashboard"

describe("getVariationChip", () => {
  it("shows the direction word and the magnitude with the unit", () => {
    expect(getVariationChip("pt-BR", 73.4, 73, "kg")).toEqual({
      direction: "up",
      text: "Subiu 0,4 kg",
    })
    expect(getVariationChip("pt-BR", 14.2, 14.5, "p.p.")).toEqual({
      direction: "down",
      text: "Caiu 0,3 p.p.",
    })
  })

  it("uses the unit of each metric", () => {
    const units = Object.fromEntries(
      WEEKLY_METRICS.map((metric) => [metric.key, metric.changeUnit]),
    )

    expect(units).toEqual({
      bodyFatPercentage: "p.p.",
      disposition: "pts",
      energy: "pts",
      musclePercentage: "p.p.",
      sleepHours: "h",
      waistCm: "cm",
      weightKg: "kg",
    })
    expect(getVariationChip("pt-BR", 81, 82.5, units.waistCm)).toMatchObject({
      text: "Caiu 1,5 cm",
    })
    expect(getVariationChip("pt-BR", 7.5, 7, units.sleepHours)).toMatchObject({
      text: "Subiu 0,5 h",
    })
    expect(getVariationChip("pt-BR", 4, 3, units.disposition)).toMatchObject({
      text: "Subiu 1,0 pts",
    })
  })

  it("words a stable change as Estável", () => {
    expect(getVariationChip("pt-BR", 73.04, 73, "kg")).toEqual({
      direction: "stable",
      text: "Estável",
    })
  })

  it("words the chip in English", () => {
    expect(getVariationChip("en", 73.4, 73, "kg").text).toBe("Up 0.4 kg")
    expect(getVariationChip("en", 14.2, 14.5, "p.p.").text).toBe(
      "Down 0.3 p.p.",
    )
    expect(getVariationChip("en", 73.04, 73, "kg").text).toBe("Stable")
    expect(getVariationChip("en", null, 73, "kg").text).toBe("No comparison")
  })

  it("has no comparison when either week lacks the metric", () => {
    const none = { direction: "none", text: "Sem comparação" }

    expect(getVariationChip("pt-BR", null, 73, "kg")).toEqual(none)
    expect(getVariationChip("pt-BR", 73, null, "kg")).toEqual(none)
    expect(getVariationChip("pt-BR", undefined, 73, "kg")).toEqual(none)
    expect(getVariationChip("pt-BR", 73, undefined, "kg")).toEqual(none)
  })
})

describe("weekly metrics for the body-state fields", () => {
  it("lists energy after disposition, with no event metric", () => {
    const keys = WEEKLY_METRICS.map((metric) => metric.key)

    expect(keys.slice(keys.indexOf("disposition"))).toEqual([
      "disposition",
      "energy",
    ])
    expect(keys).not.toContain("alcohol")
    expect(keys).not.toContain("offProtocol")
    expect(keys).not.toContain("sick")
  })

  it("hides it for the default fields and shows it once enabled", () => {
    const shown = (enabled: readonly string[]) =>
      filterShownMetrics(WEEKLY_METRICS, enabled as never).map(
        (metric) => metric.key,
      )

    expect(shown(DEFAULT_MEASUREMENT_FIELDS)).not.toContain("energy")
    expect(shown([...DEFAULT_MEASUREMENT_FIELDS, "energy"])).toContain("energy")
    expect(shown(["energy"])).toEqual(["weightKg", "energy"])
  })
})

describe("getWeekDays", () => {
  const week = {
    recordedDates: ["2026-11-09", "2026-11-11"],
    weekStartDate: "2026-11-09",
  } as WeekSummary

  it("lists Monday to Sunday with their letters", () => {
    const days = getWeekDays(week, "2026-11-12")

    const letters = (language: "en" | "pt-BR") =>
      days.map((day) => translatorFor(language)(day.letterKey)).join("")

    expect(letters("pt-BR")).toBe("STQQSSD")
    expect(letters("en")).toBe("MTWTFSS")
    expect(days[0].date).toBe("2026-11-09")
    expect(days[6].date).toBe("2026-11-15")
  })

  it("marks recorded, missing and future days and flags today", () => {
    const days = getWeekDays(week, "2026-11-12")

    expect(days.map((day) => day.status)).toEqual([
      "recorded",
      "missing",
      "recorded",
      "missing",
      "future",
      "future",
      "future",
    ])
    expect(days.filter((day) => day.isToday).map((day) => day.date)).toEqual([
      "2026-11-12",
    ])
  })
})

describe("getWeeklyEventRows", () => {
  const week = (eventDays: Partial<WeekEventDays> = {}) =>
    ({
      eventDays: {
        alcohol: 0,
        jointPain: {},
        offProtocol: 0,
        sick: 0,
        ...eventDays,
      },
    }) as WeekSummary
  const rowsOf = (current: WeekSummary, previous: WeekSummary) =>
    getWeeklyEventRows({ current, previous }).map(
      ({ days, highestLevel, label, previousDays }) => [
        label(translatorFor("en")),
        days,
        highestLevel,
        previousDays,
      ],
    )

  it("lists alcohol, then joints in catalog order, then the flags", () => {
    expect(
      rowsOf(
        week({
          alcohol: 2,
          jointPain: {
            kneeRight: { days: 3, highestLevel: 4 },
            neck: { days: 1, highestLevel: 2 },
          },
          offProtocol: 1,
          sick: 2,
        }),
        week({
          alcohol: 4,
          jointPain: { kneeRight: { days: 1, highestLevel: 5 } },
        }),
      ),
    ).toEqual([
      ["Alcohol", 2, null, 4],
      ["Pain · Neck", 1, 2, 0],
      ["Pain · Right knee", 3, 4, 1],
      ["Off-protocol weigh-in", 1, null, 0],
      ["Sick / with symptoms", 2, null, 0],
    ])
  })

  it("keeps a joint or a flag that occurred only in the previous week, at 0 days and without a level", () => {
    expect(
      rowsOf(
        week(),
        week({ jointPain: { neck: { days: 2, highestLevel: 3 } }, sick: 1 }),
      ),
    ).toEqual([
      ["Alcohol", 0, null, 0],
      ["Pain · Neck", 0, null, 2],
      ["Sick / with symptoms", 0, null, 1],
    ])
  })

  it("lists only alcohol without any occurrence, or while loading", () => {
    expect(rowsOf(week(), week())).toEqual([["Alcohol", 0, null, 0]])
    expect(getWeeklyEventRows(null).map((row) => row.key)).toEqual(["alcohol"])
  })

  it("leaves out the rows of hidden fields", () => {
    const rows = getWeeklyEventRows({
      current: week({
        jointPain: { neck: { days: 1, highestLevel: 1 } },
        offProtocol: 1,
        sick: 1,
      }),
      previous: week(),
    })
    const shown = (enabled: readonly string[]) =>
      filterShownMetrics(rows, enabled as never).map((row) => row.key)

    expect(shown([])).toEqual([])
    expect(shown(["jointPain", "sick"])).toEqual(["jointPain:neck", "sick"])
  })
})
