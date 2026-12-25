import { describe, expect, it } from "vitest"

import { weeklySummaryPayload } from "../../apps/api/src/features/reminders/weekly-summary-notification"
import { GoalStatusKind } from "../../contracts/goals"
import type { GoalMetric } from "../../contracts/goals"
import type { GoalMetricProgress } from "../../domain/goal-progress"
import { LANGUAGES } from "../../domain/language"

type PayloadInput = Parameters<typeof weeklySummaryPayload>[0]

const NO_DISTANCE: GoalStatusKind[] = ["reached", "in_band", "out_of_band"]

function row(
  metric: GoalMetric,
  status: GoalStatusKind | null,
  current: number | null = 72.4,
): GoalMetricProgress {
  return {
    current,
    expected: null,
    metric,
    remaining: status === null || NO_DISTANCE.includes(status) ? null : 1.6,
    status,
    target: 70,
  }
}

function read(input: Partial<PayloadInput> = {}) {
  return JSON.parse(
    weeklySummaryPayload({
      language: "pt-BR",
      previousWeightKg: 72.8,
      progress: { secondary: [], weight: row("weight", "on_pace") },
      units: { length: "cm", weight: "kg" },
      week: { weekEndDate: "2026-11-29", weekStartDate: "2026-11-23" },
      ...input,
    }),
  ) as { body: string; title: string; type: string }
}

const withWeight = (status: GoalStatusKind) => ({
  secondary: [],
  weight: row("weight", status),
})

describe("weeklySummaryPayload", () => {
  it("states the week, the average with its variation, the goal and the secondary targets", () => {
    const { body, title, type } = read({
      progress: {
        secondary: [row("bodyFat", "behind"), row("waist", "on_pace")],
        weight: row("weight", "on_pace"),
      },
    })

    expect(title).toMatch(/^Sua semana: 23\s–\s29 de nov\.$/)
    expect(type).toBe("weekly")
    expect(body.split("\n")).toEqual([
      "Peso médio 72,4 kg (−0,4 kg)",
      "No ritmo da meta, faltam 1,6 kg. Continue assim!",
      "Gordura: faltam 1,6 p.p. · Cintura: no ritmo",
    ])
  })

  it.each([
    [72.0, "Peso médio 72,4 kg (+0,4 kg)"],
    [72.42, "Peso médio 72,4 kg (estável)"],
    [null, "Peso médio 72,4 kg"],
  ])("compares with a previous average of %s", (previousWeightKg, line) => {
    expect(read({ previousWeightKg }).body.split("\n")[0]).toBe(line)
  })

  it("uses the account's units", () => {
    const { body } = read({
      language: "en",
      progress: {
        secondary: [row("waist", "behind")],
        weight: row("weight", "behind"),
      },
      units: { length: "in", weight: "lb" },
    })

    expect(body.split("\n")).toEqual([
      "Average weight 159.6 lb (−0.9 lb)",
      "3.5 lb to your goal. A new week starts tomorrow, let's go!",
      "Waist: 0.6 in to go",
    ])
  })

  it("leaves out a secondary target without a value in the week", () => {
    const { body } = read({
      progress: {
        secondary: [row("muscle", null, null)],
        weight: row("weight", "reached"),
      },
    })

    expect(body.split("\n")).toEqual([
      "Peso médio 72,4 kg (−0,4 kg)",
      "Você atingiu sua meta. Parabéns!",
    ])
  })

  it.each(LANGUAGES)(
    "never names an unfavorable status, nor calls it good progress, in %s",
    (language) => {
      const negative =
        /behind|out of range|passed|late|atrasad|fora d|encerrad|fuera d|vencid/i
      const praise =
        /on pace|ahead|keep it up|no ritmo|à frente|continue assim|al ritmo|en ritmo|por delante|sigue así/i

      for (const status of GoalStatusKind.options) {
        const { body } = read({
          language,
          progress: {
            secondary: [row("bodyFat", status)],
            weight: row("weight", status),
          },
        })

        expect(body, status).not.toMatch(negative)

        if (["behind", "deadline_passed", "out_of_band"].includes(status)) {
          expect(body, status).not.toMatch(praise)
        }
      }
    },
  )

  it.each(LANGUAGES)(
    "has a sentence of its own per status in %s",
    (language) => {
      const bodies = GoalStatusKind.options.map(
        (status) => read({ language, progress: withWeight(status) }).body,
      )

      expect(new Set(bodies).size).toBe(GoalStatusKind.options.length)
    },
  )
})
