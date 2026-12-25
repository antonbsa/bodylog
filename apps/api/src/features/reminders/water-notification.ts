import type { Language } from "../../../../../domain/language"
import { translate } from "../../../../../domain/messages"

const ML_STEP = 50

/** The push payload of the water reminder, with approximate amounts; `type` tells the service worker apart from the daily reminder. */
export function waterNotificationPayload(input: {
  containerMl: number
  containerName: string
  language: Language
  shortfallMl: number
}): string {
  const { containerMl, containerName, language, shortfallMl } = input
  // Spanish leaves four-digit numbers ungrouped by default.
  const format = new Intl.NumberFormat(language, { useGrouping: true })
  const ml = format.format(
    Math.max(ML_STEP, Math.round(shortfallMl / ML_STEP) * ML_STEP),
  )
  const halves = Math.round((shortfallMl / containerMl) * 2)

  return JSON.stringify({
    body:
      halves === 0
        ? translate(language, "notification.water.body", { ml })
        : translate(language, "notification.water.bodyWithContainers", {
            containers: formatHalves(halves, format),
            ml,
            name: containerName,
          }),
    title: "Weekilo",
    type: "water",
  })
}

/** A count of halves as a mixed number: ½, 1, 1½. */
function formatHalves(halves: number, format: Intl.NumberFormat): string {
  const whole = Math.floor(halves / 2)

  return `${whole > 0 ? format.format(whole) : ""}${halves % 2 === 1 ? "½" : ""}`
}
