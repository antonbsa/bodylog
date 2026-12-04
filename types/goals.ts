export type GoalType = "lose" | "gain" | "maintain"

/** A weight goal version; it applies from `startDate` through `endDate` (null while active). Dates are YYYY-MM-DD. */
export type Goal = {
  id: string
  type: GoalType
  targetWeightKg: number
  /** Manter only. */
  toleranceKg: number | null
  deadline: string | null
  weeklyRateKg: number | null
  targetBodyFatPercentage: number | null
  targetMusclePercentage: number | null
  targetWaistCm: number | null
  startWeightKg: number
  startBodyFatPercentage: number | null
  startMusclePercentage: number | null
  startWaistCm: number | null
  startDate: string
  endDate: string | null
}

/** Body of `PUT /api/goal`: the targets and pace only, since start references are computed server-side. Absent or null means unset. */
export type GoalInput = {
  type: GoalType
  targetWeightKg: number
  toleranceKg?: number | null
  deadline?: string | null
  weeklyRateKg?: number | null
  targetBodyFatPercentage?: number | null
  targetMusclePercentage?: number | null
  targetWaistCm?: number | null
}

/** Response of `GET /api/goal`. */
export type GoalResponse = { goal: Goal | null }

/** Response of `PUT /api/goal`. */
export type GoalSaveResponse = { goal: Goal }

/** Response of `GET /api/goals`, ordered by `startDate` ascending, and of the MCP tool `list_goals`. */
export type GoalListResponse = { items: Goal[] }

export type GoalMetric = "weight" | "bodyFat" | "muscle" | "waist"

export type GoalStatusKind =
  | "reached"
  | "deadline_passed"
  | "ahead"
  | "on_pace"
  | "behind"
  | "in_band"
  | "out_of_band"
  | "distance_only"

/** Computed on demand, never stored. `remaining` is the absolute distance to the target (0 once reached); `expected` is today's value on the line to the target, when there is a pace. */
export type GoalMetricStatus = {
  status: GoalStatusKind
  remaining: number
  expected: number | null
}
