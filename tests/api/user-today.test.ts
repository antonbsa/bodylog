import { describe, expect, it } from "vitest"

import {
  resolveTimeZone,
  userToday,
} from "../../apps/api/src/http/user-settings"

describe("userToday", () => {
  it("uses the stored zone", () => {
    // 02:00 UTC is still the 9th in Los Angeles and already the 10th in Tokyo
    const now = new Date("2026-06-10T02:00:00.000Z")

    expect(userToday("America/Los_Angeles", now)).toBe("2026-06-09")
    expect(userToday("Asia/Tokyo", now)).toBe("2026-06-10")
  })

  it("falls back to the default zone when none is stored", () => {
    // 01:00 UTC is 22:00 on the 9th in São Paulo
    const now = new Date("2026-06-10T01:00:00.000Z")

    expect(resolveTimeZone(null)).toBe("America/Sao_Paulo")
    expect(userToday(null, now)).toBe("2026-06-09")
  })

  it("differs from the UTC date across midnight", () => {
    const now = new Date("2026-06-10T23:30:00.000Z")

    expect(now.toISOString().slice(0, 10)).toBe("2026-06-10")
    expect(userToday("Pacific/Auckland", now)).toBe("2026-06-11")
    expect(userToday("America/Sao_Paulo", now)).toBe("2026-06-10")
  })
})
