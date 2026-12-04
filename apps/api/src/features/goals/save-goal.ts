import { addDays } from "../../../../../domain/date"
import {
  startReference,
  validateGoalAgainstStart,
  validateGoalInput,
  type GoalMetricValues,
} from "../../../../../domain/goal"
import type { Goal, GoalInput } from "../../../../../types/goals"
import { GoalRepository, type NewGoal } from "../../db/repositories/goals"
import { MeasurementRepository } from "../../db/repositories/measurements"
import { createGoalValidationError } from "../../http/request-validation"

/** Creates or changes the active goal, versioned by validity period (ADR 0054). `body` is the raw request body. */
export async function saveGoal(
  db: D1Database,
  userId: string,
  body: unknown,
  today: string,
): Promise<Goal> {
  const parsed = validateGoalInput(body, today)

  if (!parsed.ok) {
    throw createGoalValidationError(parsed.message)
  }

  const repository = new GoalRepository(db, userId)
  const active = await repository.getActive()

  // Before the start checks: an unchanged goal stays a no-op even once the target is reached
  if (
    active &&
    active.startDate < today &&
    hasSameTargets(active, parsed.value)
  ) {
    return active
  }

  const start = await loadStartReference(db, userId, today)
  const checked = validateGoalAgainstStart(parsed.value, start)

  if (!checked.ok) {
    throw createGoalValidationError(checked.message)
  }

  if (start.weightKg === null) {
    throw new Error("Start weight is checked by validateGoalAgainstStart")
  }

  const next = toNewGoal(
    parsed.value,
    { ...start, weightKg: start.weightKg },
    today,
  )
  if (!active) {
    return repository.insert(next)
  }

  // `>=` also covers a goal dated ahead of today after the device's time zone changed
  if (active.startDate >= today) {
    return repository.overwrite(active.id, {
      ...next,
      startDate: active.startDate,
    })
  }

  return repository.closeAndInsert(active.id, addDays(today, -1), next)
}

/** The start reference a goal saved on `today` gets. */
export async function loadStartReference(
  db: D1Database,
  userId: string,
  today: string,
): Promise<GoalMetricValues> {
  // Every record up to today, because the fallback to the latest value can reach back per metric
  const records = await new MeasurementRepository(db, userId).list({
    to: today,
  })

  return startReference(records, today)
}

function toNewGoal(
  input: GoalInput,
  start: GoalMetricValues & { weightKg: number },
  today: string,
): NewGoal {
  return {
    type: input.type,
    targetWeightKg: input.targetWeightKg,
    toleranceKg: input.toleranceKg ?? null,
    deadline: input.deadline ?? null,
    weeklyRateKg: input.weeklyRateKg ?? null,
    targetBodyFatPercentage: input.targetBodyFatPercentage ?? null,
    targetMusclePercentage: input.targetMusclePercentage ?? null,
    targetWaistCm: input.targetWaistCm ?? null,
    startWeightKg: start.weightKg,
    startBodyFatPercentage: start.bodyFatPercentage,
    startMusclePercentage: start.musclePercentage,
    startWaistCm: start.waistCm,
    startDate: today,
  }
}

function hasSameTargets(goal: Goal, input: GoalInput): boolean {
  return (
    goal.type === input.type &&
    goal.targetWeightKg === input.targetWeightKg &&
    goal.toleranceKg === (input.toleranceKg ?? null) &&
    goal.deadline === (input.deadline ?? null) &&
    goal.weeklyRateKg === (input.weeklyRateKg ?? null) &&
    goal.targetBodyFatPercentage === (input.targetBodyFatPercentage ?? null) &&
    goal.targetMusclePercentage === (input.targetMusclePercentage ?? null) &&
    goal.targetWaistCm === (input.targetWaistCm ?? null)
  )
}
