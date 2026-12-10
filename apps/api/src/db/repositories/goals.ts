import type { Goal } from "../../../../../contracts/goals"

/** A goal version to store: everything but the id and the end date, which the repository sets. */
export type NewGoal = Omit<Goal, "endDate" | "id">

type GoalRow = {
  id: string
  type: string
  target_weight_kg: number
  tolerance_kg: number | null
  deadline: string | null
  weekly_rate_kg: number | null
  target_body_fat_percentage: number | null
  target_muscle_percentage: number | null
  target_waist_cm: number | null
  start_weight_kg: number
  start_body_fat_percentage: number | null
  start_muscle_percentage: number | null
  start_waist_cm: number | null
  start_date: string
  end_date: string | null
}

type GoalRepositoryOptions = {
  createId?: () => string
  now?: () => Date
}

const goalColumns = `id, type, target_weight_kg, tolerance_kg, deadline, weekly_rate_kg,
  target_body_fat_percentage, target_muscle_percentage, target_waist_cm,
  start_weight_kg, start_body_fat_percentage, start_muscle_percentage, start_waist_cm,
  start_date, end_date`

/** One user's goal versions; every statement is scoped to that user. */
export class GoalRepository {
  private readonly createId: () => string
  private readonly now: () => Date

  constructor(
    private readonly db: D1Database,
    private readonly userId: string,
    options: GoalRepositoryOptions = {},
  ) {
    this.createId = options.createId ?? (() => crypto.randomUUID())
    this.now = options.now ?? (() => new Date())
  }

  async getActive(): Promise<Goal | null> {
    const row = await this.db
      .prepare(
        `SELECT ${goalColumns} FROM goals WHERE user_id = ? AND end_date IS NULL`,
      )
      .bind(this.userId)
      .first<GoalRow>()

    return row ? mapGoalRow(row) : null
  }

  /** End date of the latest closed goal, null when there is none. */
  async latestEndDate(): Promise<string | null> {
    const row = await this.db
      .prepare(
        "SELECT MAX(end_date) AS end_date FROM goals WHERE user_id = ? AND end_date IS NOT NULL",
      )
      .bind(this.userId)
      .first<{ end_date: string | null }>()

    return row?.end_date ?? null
  }

  /** Goals whose validity overlaps the inclusive range, oldest first; either bound can be omitted. */
  async list(range: { from?: string; to?: string } = {}): Promise<Goal[]> {
    const clauses = ["user_id = ?"]
    const bindings: string[] = [this.userId]

    if (range.to) {
      clauses.push("start_date <= ?")
      bindings.push(range.to)
    }

    if (range.from) {
      clauses.push("(end_date IS NULL OR end_date >= ?)")
      bindings.push(range.from)
    }

    const { results } = await this.db
      .prepare(
        `SELECT ${goalColumns} FROM goals WHERE ${clauses.join(" AND ")} ORDER BY start_date, rowid`,
      )
      .bind(...bindings)
      .all<GoalRow>()

    return results.map(mapGoalRow)
  }

  async insert(goal: NewGoal): Promise<Goal> {
    const created = { ...goal, endDate: null, id: this.createId() }

    await this.prepareInsert(created).run()

    return created
  }

  /** Replaces the targets, start date and start references of the active goal, keeping its id. */
  async overwrite(id: string, goal: NewGoal): Promise<Goal> {
    await this.db
      .prepare(
        `UPDATE goals SET type = ?, target_weight_kg = ?, tolerance_kg = ?, deadline = ?, weekly_rate_kg = ?,
           target_body_fat_percentage = ?, target_muscle_percentage = ?, target_waist_cm = ?,
           start_weight_kg = ?, start_body_fat_percentage = ?, start_muscle_percentage = ?, start_waist_cm = ?,
           start_date = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`,
      )
      .bind(
        goal.type,
        goal.targetWeightKg,
        goal.toleranceKg,
        goal.deadline,
        goal.weeklyRateKg,
        goal.targetBodyFatPercentage,
        goal.targetMusclePercentage,
        goal.targetWaistCm,
        goal.startWeightKg,
        goal.startBodyFatPercentage,
        goal.startMusclePercentage,
        goal.startWaistCm,
        goal.startDate,
        this.now().toISOString(),
        id,
        this.userId,
      )
      .run()

    return { ...goal, endDate: null, id }
  }

  /** Ends the goal `id` and opens the new one in one batch, so there is never a moment with two active goals or none. */
  async closeAndInsert(
    id: string,
    endDate: string,
    goal: NewGoal,
  ): Promise<Goal> {
    const created = { ...goal, endDate: null, id: this.createId() }

    await this.db.batch([
      this.prepareEnd(id, endDate),
      this.prepareInsert(created),
    ])

    return created
  }

  /** Returns false when the user has no goal with this id. */
  async end(id: string, endDate: string): Promise<boolean> {
    const result = await this.prepareEnd(id, endDate).run()

    return result.meta.changes > 0
  }

  /** Returns false when the user has no goal with this id. */
  async delete(id: string): Promise<boolean> {
    const result = await this.db
      .prepare("DELETE FROM goals WHERE id = ? AND user_id = ?")
      .bind(id, this.userId)
      .run()

    return result.meta.changes > 0
  }

  private prepareEnd(id: string, endDate: string) {
    return this.db
      .prepare(
        "UPDATE goals SET end_date = ?, updated_at = ? WHERE id = ? AND user_id = ?",
      )
      .bind(endDate, this.now().toISOString(), id, this.userId)
  }

  private prepareInsert(goal: Goal) {
    const timestamp = this.now().toISOString()

    return this.db
      .prepare(
        `INSERT INTO goals (id, user_id, type, target_weight_kg, tolerance_kg, deadline, weekly_rate_kg,
           target_body_fat_percentage, target_muscle_percentage, target_waist_cm,
           start_weight_kg, start_body_fat_percentage, start_muscle_percentage, start_waist_cm,
           start_date, end_date, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        goal.id,
        this.userId,
        goal.type,
        goal.targetWeightKg,
        goal.toleranceKg,
        goal.deadline,
        goal.weeklyRateKg,
        goal.targetBodyFatPercentage,
        goal.targetMusclePercentage,
        goal.targetWaistCm,
        goal.startWeightKg,
        goal.startBodyFatPercentage,
        goal.startMusclePercentage,
        goal.startWaistCm,
        goal.startDate,
        goal.endDate,
        timestamp,
        timestamp,
      )
  }
}

function mapGoalRow(row: GoalRow): Goal {
  return {
    id: row.id,
    type: row.type as Goal["type"],
    targetWeightKg: row.target_weight_kg,
    toleranceKg: row.tolerance_kg,
    deadline: row.deadline,
    weeklyRateKg: row.weekly_rate_kg,
    targetBodyFatPercentage: row.target_body_fat_percentage,
    targetMusclePercentage: row.target_muscle_percentage,
    targetWaistCm: row.target_waist_cm,
    startWeightKg: row.start_weight_kg,
    startBodyFatPercentage: row.start_body_fat_percentage,
    startMusclePercentage: row.start_muscle_percentage,
    startWaistCm: row.start_waist_cm,
    startDate: row.start_date,
    endDate: row.end_date,
  }
}
