import { describe, expect, it } from "vitest"

import { waterNotificationPayload } from "../../apps/api/src/features/reminders/water-notification"
import { LANGUAGES } from "../../domain/language"

type PayloadInput = Parameters<typeof waterNotificationPayload>[0]

function body(input: Partial<PayloadInput> = {}) {
  const payload = waterNotificationPayload({
    containerMl: 1100,
    containerName: "Bottle",
    language: "en",
    shortfallMl: 1637,
    ...input,
  })

  return (JSON.parse(payload) as { body: string }).body
}

describe("waterNotificationPayload", () => {
  it.each([
    ["en", "Bottle", "You're about 1,650 ml behind on water (≈ 1½ × Bottle)."],
    [
      "pt-BR",
      "Garrafa",
      "Você está cerca de 1.650 ml atrás no consumo de água (≈ 1½ × Garrafa).",
    ],
    [
      "es",
      "Botella",
      "Te faltan cerca de 1.650 ml de agua para ir al ritmo (≈ 1½ × Botella).",
    ],
  ] as const)("writes both amounts in %s", (language, containerName, text) => {
    expect(body({ containerName, language })).toBe(text)
  })

  it.each([
    [1, "50"],
    [24, "50"],
    [74, "50"],
    [75, "100"],
    [1624, "1,600"],
    [1625, "1,650"],
  ])("rounds %i ml to %s ml", (shortfallMl, ml) => {
    expect(body({ containerMl: 3000, shortfallMl })).toContain(
      `about ${ml} ml behind`,
    )
  })

  it.each([
    [125, "½"],
    [374, "½"],
    [375, "1"],
    [500, "1"],
    [624, "1"],
    [625, "1½"],
    [1000, "2"],
  ])("shows %i ml of a 500 ml container as %s", (shortfallMl, containers) => {
    expect(body({ containerMl: 500, shortfallMl })).toContain(
      `(≈ ${containers} × Bottle)`,
    )
  })

  it("leaves the container out below a quarter of it, even when the rounded ml reach it", () => {
    expect(body({ containerMl: 500, shortfallMl: 124 })).toBe(
      "You're about 100 ml behind on water.",
    )
    expect(body({ containerMl: 600, shortfallMl: 149 })).toBe(
      "You're about 150 ml behind on water.",
    )
  })

  it.each(LANGUAGES)(
    "keeps the container name exactly as written in %s",
    (language) => {
      const containerName = "minha GARRAFA {ml} $& 1L"

      expect(body({ containerName, language })).toContain(
        `(≈ 1½ × ${containerName}).`,
      )
    },
  )
})
