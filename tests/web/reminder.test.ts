import { describe, expect, it } from "vitest"

import { DEFAULT_REMINDER_TIME, isReminderTime } from "../../domain/reminder"

describe("isReminderTime", () => {
  it("accepts a 24-hour HH:MM and the default", () => {
    expect(isReminderTime("00:00")).toBe(true)
    expect(isReminderTime("23:59")).toBe(true)
    expect(isReminderTime(DEFAULT_REMINDER_TIME)).toBe(true)
  })

  it.each(["", "7:00", "24:00", "07:60", "07:00:00", "07-00", 700, null])(
    "rejects %j",
    (value) => {
      expect(isReminderTime(value)).toBe(false)
    },
  )
})
