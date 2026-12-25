import type { Language } from "../../../../../domain/language"
import { translate } from "../../../../../domain/messages"

/** The push payload of the water reminder; `type` tells the service worker apart from the daily reminder. */
export function waterNotificationPayload(
  language: Language,
  shortfallMl: number,
  shortfallContainers: number,
): string {
  const format = new Intl.NumberFormat(language, { maximumFractionDigits: 1 })

  return JSON.stringify({
    // Not `_one`/`_other` keys: pt-BR plural rules make 1.5 singular.
    body: translate(
      language,
      shortfallContainers === 1
        ? "notification.water.oneContainer"
        : "notification.water.containers",
      {
        containers: format.format(shortfallContainers),
        ml: format.format(shortfallMl),
      },
    ),
    title: "Weekilo",
    type: "water",
  })
}
