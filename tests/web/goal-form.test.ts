import { describe, expect, it } from "vitest"

import {
  addSecondaryTarget,
  availableSecondaryTargets,
  emptyGoalForm,
  formatGoalPace,
  goalSummaryRows,
  goalToForm,
  removeSecondaryTarget,
  setGoalType,
  setPaceChoice,
  validateGoalForm,
  type GoalFormState,
} from "../../apps/web/src/utils/goal-form"
import type { Goal } from "../../types/goals"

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

function form(overrides: Partial<GoalFormState> = {}): GoalFormState {
  return { ...emptyGoalForm(), weightDigits: "720", ...overrides }
}

describe("goal form state", () => {
  it("starts as an empty Perder goal with no pace", () => {
    expect(emptyGoalForm()).toEqual({
      deadline: "",
      paceChoice: "none",
      rateDigits: "",
      secondaryDigits: {},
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
      secondaryDigits: { bodyFatPercentage: "150", waistCm: "855" },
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

  it("adds and removes secondary targets and offers only the ones not added", () => {
    let state = form()

    expect(availableSecondaryTargets(state).map(({ key }) => key)).toEqual([
      "bodyFatPercentage",
      "musclePercentage",
      "waistCm",
    ])

    state = addSecondaryTarget(state, "waistCm")
    state = addSecondaryTarget(setPaceChoice(state, "none"), "waistCm")

    expect(state.secondaryDigits).toEqual({ waistCm: "" })
    expect(availableSecondaryTargets(state).map(({ key }) => key)).toEqual([
      "bodyFatPercentage",
      "musclePercentage",
    ])
    expect(removeSecondaryTarget(state, "waistCm").secondaryDigits).toEqual({})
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

  it("sends the chosen pace, the Manter tolerance and the added targets", () => {
    expect(
      validateGoalForm(
        form({
          deadline: "2027-03-15",
          paceChoice: "deadline",
          secondaryDigits: { bodyFatPercentage: "150" },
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
        form({ deadline: TODAY, paceChoice: "deadline" }),
        TODAY,
      ),
    ).toMatchObject({
      field: "deadline",
      message: "O prazo precisa ser uma data futura.",
    })
  })

  it("flags a chosen pace or target left empty instead of dropping it", () => {
    expect(
      validateGoalForm(form({ paceChoice: "deadline" }), TODAY),
    ).toMatchObject({ field: "deadline", ok: false })
    expect(validateGoalForm(form({ paceChoice: "rate" }), TODAY)).toMatchObject(
      {
        field: "weeklyRateKg",
        ok: false,
      },
    )
    expect(
      validateGoalForm(form({ secondaryDigits: { waistCm: "" } }), TODAY),
    ).toMatchObject({ field: "targetWaistCm", ok: false })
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
      { label: "Alvo de gordura corporal", value: "15,0 %" },
      { label: "Alvo de cintura", value: "85,0 cm" },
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
