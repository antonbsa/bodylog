import type { Language } from "../../../../../domain/language"

type Shortfall = { ml: string; containers: string; isOneContainer: boolean }

// The Worker doesn't share the web catalogs, so the notification's text lives here.
const BODIES: Record<Language, (shortfall: Shortfall) => string> = {
  en: ({ ml, containers, isOneContainer }) =>
    `You're ${ml} ml behind on water (${containers} ${isOneContainer ? "container" : "containers"}).`,
  "pt-BR": ({ ml, containers, isOneContainer }) =>
    `Você está ${ml} ml atrás no consumo de água (${containers} ${isOneContainer ? "recipiente" : "recipientes"}).`,
  es: ({ ml, containers, isOneContainer }) =>
    `Te faltan ${ml} ml de agua para ir al ritmo (${containers} ${isOneContainer ? "recipiente" : "recipientes"}).`,
}

/** The push payload of the water reminder; `type` tells the service worker apart from the daily reminder. */
export function waterNotificationPayload(
  language: Language,
  shortfallMl: number,
  shortfallContainers: number,
): string {
  const format = new Intl.NumberFormat(language, { maximumFractionDigits: 1 })

  return JSON.stringify({
    body: BODIES[language]({
      containers: format.format(shortfallContainers),
      isOneContainer: shortfallContainers === 1,
      ml: format.format(shortfallMl),
    }),
    title: "Weekilo",
    type: "water",
  })
}
