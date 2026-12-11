import { addDays } from "../../../../../domain/date"
import {
  hasSameTargets,
  keptStartReference,
  startReference,
  validateGoalAgainstStart,
  validateGoalInput,
  type GoalMetricValues,
} from "../../../../../domain/goal"
import type {
  Goal,
  GoalInput,
  GoalStartBound,
} from "../../../../../contracts/goals"
import type { NewGoal } from "../../db/repositories/goals"
import type { RequestRepositories } from "../../http/request-repositories"
import { createGoalValidationError } from "../../http/request-validation"

type GoalRepositories = Pick<RequestRepositories, "goals" | "measurements">

/** Creates or changes the active goal, versioned by validity period (ADR 0054). `body` is the raw request body; its `startDate` defaults to `today`. */
export async function saveGoal(
  repositories: GoalRepositories,
  body: unknown,
  today: string,
): Promise<Goal> {
  const repository = repositories.goals
  const [active, minStart] = await Promise.all([
    repository.getActive(),
    loadMinStart(repositories),
  ])
  const parsed = validateGoalInput(body, today, minStart, active)

  if (!parsed.ok) {
    throw createGoalValidationError(parsed.message)
  }

  const startDate = parsed.value.startDate ?? today

  const keepsTargets = active !== null && hasSameTargets(active, parsed.value)

  // Before the start checks: an unchanged goal stays a no-op even once the target is reached; one started today is saved again, so its references pick up today's records
  if (
    active &&
    keepsTargets &&
    active.startDate < today &&
    (parsed.value.startDate == null || startDate === active.startDate)
  ) {
    return active
  }

  const reference = await loadStartReference(repositories, startDate)
  const start =
    active && startDate === active.startDate
      ? keptStartReference(reference, active)
      : reference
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
    startDate,
  )

  if (!active) {
    return repository.insert(next)
  }

  // A start moved back replaces the active goal instead of closing it before it started; a start-only move is a correction, since a version would floor every later start at it
  if (startDate <= active.startDate || keepsTargets) {
    return repository.overwrite(active.id, next)
  }

  return repository.closeAndInsert(active.id, addDays(startDate, -1), next)
}

/** The first day a new goal may start: the later of the first weight record (weight is required, so the first record) and the day after the latest closed goal ended; null when neither exists. */
export async function loadMinStart(
  repositories: GoalRepositories,
): Promise<GoalStartBound | null> {
  const [firstWeightDate, endDate] = await Promise.all([
    repositories.measurements.firstDate(),
    repositories.goals.latestEndDate(),
  ])
  const afterPreviousGoal = endDate === null ? null : addDays(endDate, 1)

  if (
    afterPreviousGoal !== null &&
    (firstWeightDate === null || afterPreviousGoal >= firstWeightDate)
  ) {
    return { date: afterPreviousGoal, reason: "previous_goal" }
  }

  return firstWeightDate === null
    ? null
    : { date: firstWeightDate, reason: "first_weight" }
}

/** The start reference a goal starting on `date` gets. */
export async function loadStartReference(
  repositories: GoalRepositories,
  date: string,
): Promise<GoalMetricValues> {
  // Every record, because the per-metric fallbacks reach back before the date and, for secondary metrics, past it
  const records = await repositories.measurements.list()

  return startReference(records, date)
}

function toNewGoal(
  input: GoalInput,
  start: GoalMetricValues & { weightKg: number },
  startDate: string,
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
    startDate,
  }
}
