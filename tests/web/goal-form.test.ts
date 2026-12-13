import { describe, expect, it } from "vitest"

import {
  currentValueHint,
  earliestStart,
  emptyGoalForm,
  formatGoalPace,
  goalPreview,
  goalStartHint,
  goalSummaryRows,
  goalToForm,
  maintainBandHint,
  setGoalType,
  startReferenceLabel,
  validateGoalForm,
  type GoalFormState,
} from "../../apps/web/src/lib/goal-form"
import type { Goal } from "../../contracts/goals"

const TODAY = "2026-06-10"

function goal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: "g1",
    type: "lose",
    targetWeightKg: 72,
    toleranceKg: null,
    deadline: null,
    weeklyRateKg: null,
    targetBodyFatPercentage: null,
    targetMusclePercentage: null,
    targetWaistCm: null,
    startWeightKg: 80,
    startBodyFatPercentage: null,
    startMusclePercentage: null,
    startWaistCm: null,
    startDate: TODAY,
    endDate: null,
    ...overrides,
  }
}

const NO_SECONDARY = {
  bodyFatPercentage: "",
  musclePercentage: "",
  waistCm: "",
}

function form(overrides: Partial<GoalFormState> = {}): GoalFormState {
  return { ...emptyGoalForm(), weightDigits: "720", ...overrides }
}

describe("goal form state", () => {
  it("starts as an empty Perder goal with no pace, starting on the given day", () => {
    expect(emptyGoalForm(TODAY)).toEqual({
      deadline: "",
      paceChoice: "none",
      rateDigits: "",
      secondaryDigits: NO_SECONDARY,
      startDate: TODAY,
      toleranceDigits: "",
      type: "lose",
      weightDigits: "",
    })
  })

  it("prefills the form from a goal, masked digits and pace choice included", () => {
    expect(
      goalToForm(
        goal({
          deadline: "2027-03-15",
          targetBodyFatPercentage: 15,
          targetWaistCm: 85.5,
        }),
      ),
    ).toEqual({
      deadline: "2027-03-15",
      paceChoice: "deadline",
      rateDigits: "",
      secondaryDigits: {
        bodyFatPercentage: "150",
        musclePercentage: "",
        waistCm: "855",
      },
      startDate: TODAY,
      toleranceDigits: "",
      type: "lose",
      weightDigits: "720",
    })
    expect(goalToForm(goal({ weeklyRateKg: 0.5 }))).toMatchObject({
      paceChoice: "rate",
      rateDigits: "50",
    })
    expect(
      goalToForm(goal({ type: "maintain", toleranceKg: 1 })),
    ).toMatchObject({ paceChoice: "none", toleranceDigits: "10" })
  })

  it("clears the pace when switching to Manter and keeps the tolerance", () => {
    const state = form({
      deadline: "2027-03-15",
      paceChoice: "deadline",
      rateDigits: "50",
    })
    const maintain = setGoalType(state, "maintain")

    expect(maintain).toMatchObject({
      deadline: "",
      paceChoice: "none",
      rateDigits: "",
      type: "maintain",
    })
    expect(
      setGoalType({ ...maintain, toleranceDigits: "10" }, "maintain")
        .toleranceDigits,
    ).toBe("10")
  })

  it("sets Manter's target to the current weight when there is one", () => {
    expect(setGoalType(form(), "maintain", 72.66).weightDigits).toBe("727")
    expect(setGoalType(form(), "maintain", null).weightDigits).toBe("720")
    expect(setGoalType(form(), "gain", 72.66).weightDigits).toBe("720")
  })

  it("drops the tolerance when switching away from Manter and keeps the pace", () => {
    const state = form({
      paceChoice: "rate",
      rateDigits: "50",
      toleranceDigits: "10",
      type: "maintain",
    })

    expect(setGoalType(state, "gain")).toMatchObject({
      toleranceDigits: "",
      type: "gain",
    })
    expect(
      setGoalType(form({ paceChoice: "rate", rateDigits: "50" }), "gain"),
    ).toMatchObject({ paceChoice: "rate", rateDigits: "50" })
  })

  it("shows the current value under a secondary target", () => {
    expect(currentValueHint(24.06, 1)).toBe("atual: 24,1")
    expect(currentValueHint(null, 1)).toBe("")
  })

  it("previews the distance to the target, or Manter's band", () => {
    expect(goalPreview(form(), 80.25)).toEqual({
      current: "80,3",
      detail: "8,3 kg até o alvo",
      target: "72,0",
    })
    expect(
      goalPreview(form({ toleranceDigits: "10", type: "maintain" }), 72),
    ).toMatchObject({ detail: "Faixa de 71,0 a 73,0 kg" })
    expect(goalPreview(form({ weightDigits: "" }), null)).toEqual({
      current: "—",
      detail: null,
      target: "—",
    })
    expect(goalPreview(form({ type: "maintain" }), 72).detail).toBeNull()
  })
})

describe("start date", () => {
  it("prefills the form with the goal's own start", () => {
    expect(goalToForm(goal({ startDate: "2026-06-01" })).startDate).toBe(
      "2026-06-01",
    )
  })

  it("sends the chosen start, and flags one before the previous goal ended", () => {
    expect(
      validateGoalForm(form({ startDate: "2026-06-03" }), TODAY),
    ).toMatchObject({ ok: true, value: { startDate: "2026-06-03" } })
    expect(
      validateGoalForm(form({ startDate: "2026-06-03" }), TODAY, null, {
        date: "2026-06-04",
        reason: "previous_goal",
      }),
    ).toEqual({
      code: "GOAL_START_BEFORE_PREVIOUS_GOAL_END",
      field: "startDate",
      message:
        "A meta precisa começar depois de 03/06/2026, quando a meta anterior terminou.",
      ok: false,
      params: { date: "2026-06-03" },
    })
  })

  it("lets the start picker reach back to the active goal's own start", () => {
    const bound = { date: "2026-06-05", reason: "first_weight" } as const

    expect(earliestStart(null, null)).toBeNull()
    expect(earliestStart(bound, null)).toBe("2026-06-05")
    expect(earliestStart(bound, goal({ startDate: "2026-06-01" }))).toBe(
      "2026-06-01",
    )
    expect(earliestStart(bound, goal({ startDate: "2026-06-07" }))).toBe(
      "2026-06-05",
    )
  })

  it("keeps the saved deadline valid once past", () => {
    const expired = form({
      deadline: "2026-06-05",
      paceChoice: "deadline",
      startDate: "2026-06-01",
    })

    expect(validateGoalForm(expired, TODAY)).toMatchObject({
      field: "deadline",
      ok: false,
    })
    expect(
      validateGoalForm(expired, TODAY, null, null, {
        deadline: "2026-06-05",
        startDate: "2026-06-01",
      }),
    ).toMatchObject({ ok: true, value: { deadline: "2026-06-05" } })
  })

  it("warns about a new phase only when the targets change and the start moves later", () => {
    const active = goal({ startDate: "2026-06-01" })
    const hint = (overrides: Partial<GoalFormState>) =>
      goalStartHint(
        active,
        validateGoalForm(form({ ...goalToForm(active), ...overrides }), TODAY),
      )

    expect(hint({ startDate: "2026-06-05", weightDigits: "700" })).toBe(
      "Uma data posterior inicia uma nova fase; a meta atual fica no histórico.",
    )
    expect(hint({ startDate: "2026-06-05" })).toBeNull()
    expect(hint({ startDate: "2026-06-01", weightDigits: "700" })).toBeNull()
    expect(
      goalStartHint(
        null,
        validateGoalForm(form({ startDate: "2026-06-05" }), TODAY),
      ),
    ).toBeNull()
  })

  it("labels the preview's reference Atual today and Em DD/MM otherwise", () => {
    expect(startReferenceLabel(TODAY, TODAY)).toBe("Atual")
    expect(startReferenceLabel("2026-06-03", TODAY)).toBe("Em 03/06")
  })
})

describe("validateGoalForm", () => {
  it("turns the digits into the request body, with unset fields as null", () => {
    expect(validateGoalForm(form(), TODAY)).toEqual({
      ok: true,
      value: {
        deadline: null,
        targetBodyFatPercentage: null,
        targetMusclePercentage: null,
        targetWaistCm: null,
        targetWeightKg: 72,
        toleranceKg: null,
        type: "lose",
        weeklyRateKg: null,
      },
    })
  })

  it("sends the chosen pace, the Manter tolerance and the filled targets", () => {
    expect(
      validateGoalForm(
        form({
          deadline: "2027-03-15",
          paceChoice: "deadline",
          secondaryDigits: { ...NO_SECONDARY, bodyFatPercentage: "150" },
        }),
        TODAY,
      ),
    ).toMatchObject({
      ok: true,
      value: { deadline: "2027-03-15", targetBodyFatPercentage: 15 },
    })
    expect(
      validateGoalForm(form({ paceChoice: "rate", rateDigits: "50" }), TODAY),
    ).toMatchObject({ ok: true, value: { weeklyRateKg: 0.5 } })
    expect(
      validateGoalForm(
        form({ toleranceDigits: "10", type: "maintain" }),
        TODAY,
      ),
    ).toMatchObject({ ok: true, value: { toleranceKg: 1, type: "maintain" } })
  })

  it("passes the domain's field and message through", () => {
    expect(validateGoalForm(form({ weightDigits: "" }), TODAY)).toEqual({
      code: "GOAL_TARGET_WEIGHT_REQUIRED",
      field: "targetWeightKg",
      message: "Informe o peso alvo.",
      ok: false,
    })
    expect(validateGoalForm(form({ type: "maintain" }), TODAY)).toMatchObject({
      field: "toleranceKg",
      ok: false,
    })
    expect(
      validateGoalForm(
        form({ deadline: "2026-06-10", paceChoice: "deadline" }),
        TODAY,
      ),
    ).toMatchObject({
      code: "GOAL_DEADLINE_NOT_FUTURE",
      field: "deadline",
      message: "O prazo precisa ser uma data futura.",
    })
    expect(
      validateGoalForm(form({ deadline: "", paceChoice: "deadline" }), TODAY),
    ).toMatchObject({
      code: "GOAL_DEADLINE_REQUIRED",
      field: "deadline",
      message: "Escolha a data do prazo.",
    })
  })

  it("runs the start checks when the start reference is loaded", () => {
    const start = {
      bodyFatPercentage: null,
      musclePercentage: null,
      waistCm: null,
      weightKg: 72.66,
    }

    expect(validateGoalForm(form({ type: "gain" }), TODAY, start)).toEqual({
      code: "GOAL_GAIN_TARGET_NOT_ABOVE_CURRENT",
      field: "targetWeightKg",
      message:
        "Para ganhar peso, a meta precisa ser maior que o peso atual (72,66 kg).",
      ok: false,
      params: { current: 72.66 },
    })
    expect(validateGoalForm(form(), TODAY, start)).toMatchObject({ ok: true })
    expect(validateGoalForm(form({ type: "gain" }), TODAY)).toMatchObject({
      ok: true,
    })
  })

  it("suggests Perder or Ganhar when the current weight is outside Manter's band", () => {
    const maintain = form({ toleranceDigits: "10", type: "maintain" })

    expect(maintainBandHint(maintain, 72.5)).toBeNull()
    expect(maintainBandHint(maintain, 73)).toBeNull()
    expect(maintainBandHint(maintain, 74.2)).toBe(
      "Atual: 74,2 kg, fora da faixa. Use Perder.",
    )
    expect(maintainBandHint(maintain, 70)).toBe(
      "Atual: 70 kg, fora da faixa. Use Ganhar.",
    )
    expect(maintainBandHint({ ...maintain, type: "lose" }, 80)).toBeNull()
    expect(
      maintainBandHint({ ...maintain, toleranceDigits: "" }, 80),
    ).toBeNull()
    expect(maintainBandHint(maintain, null)).toBeNull()
  })

  it("flags a chosen pace left empty, while an empty secondary target is none", () => {
    expect(validateGoalForm(form({ paceChoice: "rate" }), TODAY)).toMatchObject(
      {
        field: "weeklyRateKg",
        ok: false,
      },
    )
    expect(validateGoalForm(form(), TODAY)).toMatchObject({
      ok: true,
      value: { targetWaistCm: null },
    })
  })
})

describe("goal summary", () => {
  it("formats a Perder goal with a deadline and secondary targets", () => {
    expect(
      goalSummaryRows(
        goal({
          deadline: "2027-03-15",
          targetBodyFatPercentage: 15,
          targetWaistCm: 85,
        }),
      ),
    ).toEqual([
      { label: "Objetivo", value: "Perder · 72,0 kg" },
      { label: "Ritmo", value: "Prazo 15/03/2027" },
      { label: "Gordura corporal", value: "15,0 %" },
      { label: "Cintura", value: "85,0 cm" },
    ])
  })

  it("formats Manter with its tolerance and no pace", () => {
    expect(
      goalSummaryRows(
        goal({ targetWeightKg: 75, toleranceKg: 1, type: "maintain" }),
      ),
    ).toEqual([
      { label: "Objetivo", value: "Manter · 75,0 kg" },
      { label: "Tolerância", value: "± 1,0 kg" },
    ])
  })

  it("formats the three paces", () => {
    expect(formatGoalPace(goal({ weeklyRateKg: 0.5 }))).toBe(
      "0,5 kg por semana",
    )
    expect(formatGoalPace(goal({ weeklyRateKg: 0.25 }))).toBe(
      "0,25 kg por semana",
    )
    expect(formatGoalPace(goal())).toBe("Sem prazo")
    expect(
      goalSummaryRows(goal({ targetWeightKg: 90, type: "gain" }))[0].value,
    ).toBe("Ganhar · 90,0 kg")
  })
})
