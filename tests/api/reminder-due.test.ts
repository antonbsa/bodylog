import { describe, expect, it } from "vitest"

import { isReminderDue } from "../../apps/api/src/features/reminders/due"

describe("isReminderDue", () => {
  it("is due at the reminder time in the user's zone", () => {
    // 07:00 in Tokyo (UTC+9) is 22:00 UTC the day before.
    expect(
      isReminderDue("Asia/Tokyo", "07:00", new Date("2026-06-09T22:00:00Z")),
    ).toBe(true)
  })

  it("is not due a minute before or after", () => {
    expect(
      isReminderDue("Asia/Tokyo", "07:00", new Date("2026-06-09T21:59:00Z")),
    ).toBe(false)
    expect(
      isReminderDue("Asia/Tokyo", "07:00", new Date("2026-06-09T22:01:00Z")),
    ).toBe(false)
  })

  it("ignores the seconds inside the matching minute", () => {
    expect(
      isReminderDue("Asia/Tokyo", "07:00", new Date("2026-06-09T22:00:59Z")),
    ).toBe(true)
  })

  it("reads a user with no stored zone as America/Sao_Paulo", () => {
    // 07:00 in São Paulo (UTC-3) is 10:00 UTC.
    expect(isReminderDue(null, "07:00", new Date("2026-06-10T10:00:00Z"))).toBe(
      true,
    )
    expect(isReminderDue(null, "07:00", new Date("2026-06-10T07:00:00Z"))).toBe(
      false,
    )
  })

  it("follows the zone's offset across a daylight saving change", () => {
    // New York moved to UTC-4 on 2026-03-08, so 07:00 local is 12:00 UTC before and 11:00 UTC after.
    expect(
      isReminderDue(
        "America/New_York",
        "07:00",
        new Date("2026-03-07T12:00:00Z"),
      ),
    ).toBe(true)
    expect(
      isReminderDue(
        "America/New_York",
        "07:00",
        new Date("2026-03-08T12:00:00Z"),
      ),
    ).toBe(false)
    expect(
      isReminderDue(
        "America/New_York",
        "07:00",
        new Date("2026-03-08T11:00:00Z"),
      ),
    ).toBe(true)
  })

  it("skips a time the zone doesn't have on its spring-forward day", () => {
    // 02:30 doesn't exist in New York on 2026-03-08: the clock jumps from 02:00 to 03:00.
    for (const hour of [6, 7, 8]) {
      expect(
        isReminderDue(
          "America/New_York",
          "02:30",
          new Date(`2026-03-08T0${hour}:30:00Z`),
        ),
      ).toBe(false)
    }
  })
})
