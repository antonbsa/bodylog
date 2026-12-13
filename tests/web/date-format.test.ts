import { describe, expect, it } from "vitest"

import { addDays } from "../../domain/date"
import {
  formatAxisDate,
  formatDayLabel,
  formatDisplayDateFromIso,
  formatDayMonth,
  formatRowDate,
  formatWeekRange,
  getMonthRange,
  getTodayIsoDate,
  isPastOrTodayIsoDate,
  parseDisplayDate,
  parseIsoDate,
  toIsoDate,
} from "../../apps/web/src/lib/date-format"

describe("registration date helpers", () => {
  it.each([
    ["en", "Thu, Nov 12", "11/12", "11/12/2026"],
    ["pt-BR", "qui, 12 nov", "12/11", "12/11/2026"],
    ["es", "jue, 12 nov", "12/11", "12/11/2026"],
  ] as const)(
    "formats the date bar label, day/month and full date in %s",
    (language, label, dayMonth, full) => {
      expect(formatDayLabel(language, "2026-11-12")).toBe(label)
      expect(formatDayMonth(language, "2026-11-12")).toBe(dayMonth)
      expect(formatDisplayDateFromIso(language, "2026-11-12")).toBe(full)
    },
  )

  it.each([
    ["en", "Nov 9–15", "Nov 30 – Dec 6"],
    ["pt-BR", "9–15 nov", "30 nov – 6 dez"],
    ["es", "9–15 nov", "30 nov – 6 dic"],
  ] as const)(
    "formats week ranges in %s, spelling both months across a month end",
    (language, within, across) => {
      expect(formatWeekRange(language, "2026-11-09", "2026-11-15")).toBe(within)
      expect(formatWeekRange(language, "2026-11-30", "2026-12-06")).toBe(across)
    },
  )

  it("accepts only real dates up to today", () => {
    const today = getTodayIsoDate()

    expect(isPastOrTodayIsoDate(today)).toBe(true)
    expect(isPastOrTodayIsoDate("2026-06-10")).toBe(true)
    expect(isPastOrTodayIsoDate(addDays(today, 1))).toBe(false)
    expect(isPastOrTodayIsoDate("2026-02-31")).toBe(false)
    expect(isPastOrTodayIsoDate("10/06/2026")).toBe(false)
    expect(isPastOrTodayIsoDate(null)).toBe(false)
  })
})

describe("calendar date helpers", () => {
  it("round-trips an ISO date through a local Date", () => {
    expect(toIsoDate(parseIsoDate("2026-03-01"))).toBe("2026-03-01")
    expect(toIsoDate(new Date(2026, 11, 31, 23, 59))).toBe("2026-12-31")
  })

  it("gives the first and last day of a month, including leap February", () => {
    expect(getMonthRange(parseIsoDate("2026-11-13"))).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
    })
    expect(getMonthRange(parseIsoDate("2028-02-10"))).toEqual({
      from: "2028-02-01",
      to: "2028-02-29",
    })
  })
})

describe("formatRowDate", () => {
  it.each([
    ["en", "Mon 11/09", "Sat 11/14"],
    ["pt-BR", "seg 09/11", "sáb 14/11"],
    ["es", "lun 09/11", "sáb 14/11"],
  ] as const)(
    "joins the short weekday and the day/month in %s",
    (language, monday, saturday) => {
      expect(formatRowDate(language, "2026-11-09")).toBe(monday)
      expect(formatRowDate(language, "2026-11-14")).toBe(saturday)
    },
  )
})

describe("formatAxisDate", () => {
  it("shows the day and month, or month and year on a long range", () => {
    expect(formatAxisDate("en", "2026-11-12", false)).toBe("Nov 12")
    expect(formatAxisDate("pt-BR", "2026-11-12", false)).toBe("12 nov")
    expect(formatAxisDate("en", "2026-11-12", true)).toBe("Nov 26")
  })
})

describe("parseDisplayDate", () => {
  it("reads the day and month in the language's order", () => {
    expect(parseDisplayDate("en", "11/12/2026")).toBe("2026-11-12")
    expect(parseDisplayDate("pt-BR", "12/11/2026")).toBe("2026-11-12")
    expect(parseDisplayDate("es", "12/11/2026")).toBe("2026-11-12")
  })

  it("rejects a date that does not exist in that order, and other shapes", () => {
    expect(parseDisplayDate("en", "13/11/2026")).toBeNull()
    expect(parseDisplayDate("pt-BR", "02/31/2026")).toBeNull()
    expect(parseDisplayDate("pt-BR", "2026-11-12")).toBeNull()
    expect(parseDisplayDate("en", "")).toBeNull()
  })
})
