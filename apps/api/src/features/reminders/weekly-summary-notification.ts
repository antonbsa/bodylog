import type { GoalMetric, GoalStatusKind } from "../../../../../contracts/goals"
import type {
  GoalMetricProgress,
  GoalProgress,
} from "../../../../../domain/goal-progress"
import type { Language } from "../../../../../domain/language"
import {
  lengthFromCm,
  type LengthUnit,
  weightFromKg,
  type WeightUnit,
} from "../../../../../domain/units"
import {
  DISPLAYED_DECIMALS,
  variationOf,
} from "../../../../../domain/week-comparison"
import type { WeekRange } from "../../../../../domain/week-range"

type Units = { length: LengthUnit; weight: WeightUnit }

type SecondaryMetric = Exclude<GoalMetric, "weight">

type Texts = {
  title: (week: string) => string
  weight: (average: string, variation: string | null) => string
  stable: string
  /** The sentence on the weight goal; `left` is the distance to the target, such as "1.6 kg". */
  goal: Record<GoalStatusKind, (left: string) => string>
  metrics: Record<SecondaryMetric, string>
  /** The statuses a secondary target names; the others show the distance left. */
  secondary: Partial<Record<GoalStatusKind, string>>
  left: (left: string) => string
}

// The Worker doesn't share the web catalogs, so the notification's text lives here.
// An unfavorable status is never named, but its sentence must not claim good progress either (ADR 0072).
const TEXTS: Record<Language, Texts> = {
  en: {
    title: (week) => `Your week: ${week}`,
    weight: (average, variation) =>
      `Average weight ${average}${variation ? ` (${variation})` : ""}`,
    stable: "stable",
    goal: {
      reached: () => "You reached your goal. Congratulations!",
      ahead: (left) => `Ahead of plan, only ${left} to go!`,
      on_pace: (left) => `Right on pace, ${left} to go. Keep it up!`,
      behind: (left) =>
        `${left} to your goal. A new week starts tomorrow, let's go!`,
      deadline_passed: (left) =>
        `${left} to your goal. It's still yours to reach!`,
      in_band: () => "Right within your goal range. Keep it up!",
      out_of_band: () =>
        "A new week starts tomorrow, a great time to get back to your range!",
      distance_only: (left) => `${left} to your goal. One step at a time!`,
    },
    metrics: { bodyFat: "Body fat", muscle: "Muscle", waist: "Waist" },
    secondary: {
      reached: "goal reached",
      ahead: "ahead of plan",
      on_pace: "on pace",
      in_band: "in range",
    },
    left: (left) => `${left} to go`,
  },
  "pt-BR": {
    title: (week) => `Sua semana: ${week}`,
    weight: (average, variation) =>
      `Peso médio ${average}${variation ? ` (${variation})` : ""}`,
    stable: "estável",
    goal: {
      reached: () => "Você atingiu sua meta. Parabéns!",
      ahead: (left) => `À frente do plano, faltam só ${left}!`,
      on_pace: (left) => `No ritmo da meta, faltam ${left}. Continue assim!`,
      behind: (left) =>
        `Faltam ${left} para a meta. Amanhã começa uma nova semana, vamos lá!`,
      deadline_passed: (left) =>
        `Faltam ${left} para a meta. Ela ainda é sua para alcançar!`,
      in_band: () => "Dentro da faixa da meta. Continue assim!",
      out_of_band: () =>
        "Amanhã começa uma nova semana, ótima hora para voltar à sua faixa!",
      distance_only: (left) =>
        `Faltam ${left} para a meta. Um passo de cada vez!`,
    },
    metrics: { bodyFat: "Gordura", muscle: "Músculo", waist: "Cintura" },
    secondary: {
      reached: "meta atingida",
      ahead: "à frente do plano",
      on_pace: "no ritmo",
      in_band: "na faixa",
    },
    left: (left) => `faltam ${left}`,
  },
  es: {
    title: (week) => `Tu semana: ${week}`,
    weight: (average, variation) =>
      `Peso medio ${average}${variation ? ` (${variation})` : ""}`,
    stable: "estable",
    goal: {
      reached: () => "Alcanzaste tu meta. ¡Felicitaciones!",
      ahead: (left) => `Por delante del plan, ¡solo faltan ${left}!`,
      on_pace: (left) => `Al ritmo de tu meta, faltan ${left}. ¡Sigue así!`,
      behind: (left) =>
        `Faltan ${left} para tu meta. Mañana empieza una nueva semana, ¡vamos!`,
      deadline_passed: (left) =>
        `Faltan ${left} para tu meta. ¡Todavía puedes alcanzarla!`,
      in_band: () => "Dentro del rango de tu meta. ¡Sigue así!",
      out_of_band: () =>
        "Mañana empieza una nueva semana, ¡gran momento para volver a tu rango!",
      distance_only: (left) => `Faltan ${left} para tu meta. ¡Paso a paso!`,
    },
    metrics: { bodyFat: "Grasa corporal", muscle: "Músculo", waist: "Cintura" },
    secondary: {
      reached: "meta alcanzada",
      ahead: "por delante del plan",
      on_pace: "en ritmo",
      in_band: "en rango",
    },
    left: (left) => `faltan ${left}`,
  },
}

/** The push payload of the weekly summary; `type` tells the service worker apart from the reminders. */
export function weeklySummaryPayload({
  language,
  previousWeightKg,
  progress,
  units,
  week,
}: {
  language: Language
  /** The average of the week before; null without a record in it. */
  previousWeightKg: number | null
  progress: GoalProgress
  units: Units
  week: WeekRange
}): string {
  const texts = TEXTS[language]
  const { weight } = progress
  const decimals = DISPLAYED_DECIMALS.weightKg
  const format = new Intl.NumberFormat(language, {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  })
  const amount = (value: number, metric: GoalMetric) =>
    metric === "weight"
      ? `${format.format(weightFromKg(value, units.weight))} ${units.weight}`
      : metric === "waist"
        ? `${format.format(lengthFromCm(value, units.length))} ${units.length}`
        : `${format.format(value)} p.p.`

  function variationText(): string | null {
    const { change, direction } = variationOf(
      weight.current === null
        ? null
        : weightFromKg(weight.current, units.weight),
      previousWeightKg === null
        ? null
        : weightFromKg(previousWeightKg, units.weight),
      decimals,
    )

    if (direction === "none") {
      return null
    }

    return direction === "stable"
      ? texts.stable
      : `${change > 0 ? "+" : "−"}${format.format(Math.abs(change))} ${units.weight}`
  }

  function secondaryText(row: GoalMetricProgress): string[] {
    if (row.metric === "weight" || row.status === null) {
      return []
    }

    const status =
      texts.secondary[row.status] ??
      texts.left(amount(row.remaining ?? 0, row.metric))

    return [`${texts.metrics[row.metric]}: ${status}`]
  }

  const lines = [
    texts.weight(amount(weight.current ?? 0, "weight"), variationText()),
    weight.status === null
      ? ""
      : texts.goal[weight.status](amount(weight.remaining ?? 0, "weight")),
    progress.secondary.flatMap(secondaryText).join(" · "),
  ]

  return JSON.stringify({
    body: lines.filter((line) => line !== "").join("\n"),
    title: texts.title(weekText(language, week)),
    type: "weekly",
  })
}

/** The week as a short date range, such as "Nov 23 – 29". */
function weekText(
  language: Language,
  { weekEndDate, weekStartDate }: WeekRange,
): string {
  const utcDay = (date: string) => new Date(`${date}T00:00:00.000Z`)

  return new Intl.DateTimeFormat(language, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).formatRange(utcDay(weekStartDate), utcDay(weekEndDate))
}
