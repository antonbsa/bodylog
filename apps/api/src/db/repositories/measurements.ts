import { isJointKey, recordedJointPain } from "../../../../../domain/joints"
import type { JointPain } from "../../../../../contracts/measurements"
import { Measurement } from "../../domain/measurement"
import type {
  CreateMeasurementInput,
  ImportedMeasurementRow,
  UpdateMeasurementByDateInput,
} from "../../types"

type MeasurementRow = {
  id: string
  date: string
  weight_kg: number
  body_fat_percentage: number | null
  muscle_percentage: number | null
  resting_metabolism_kcal: number | null
  waist_cm: number | null
  sleep_hours: number | null
  disposition: number | null
  energy: number | null
  alcohol: number | null
  off_protocol: number | null
  sick: number | null
  notes: string | null
  created_at: string
  updated_at: string
}

type JointPainRow = {
  joint: string
  level: number
  measurement_id: string
}

type MeasurementRepositoryOptions = {
  createId?: () => string
  now?: () => Date
}

type ListMeasurementsOptions = {
  /** Exclusive upper bound, unlike the inclusive `to`. */
  before?: string
  from?: string
  limit?: number
  offset?: number
  order?: "asc" | "desc"
  to?: string
}

const measurementColumns = `
  id,
  date,
  weight_kg,
  body_fat_percentage,
  muscle_percentage,
  resting_metabolism_kcal,
  waist_cm,
  sleep_hours,
  disposition,
  energy,
  alcohol,
  off_protocol,
  sick,
  notes,
  created_at,
  updated_at
`

const importableFieldColumns = [
  ["bodyFatPercentage", "body_fat_percentage"],
  ["musclePercentage", "muscle_percentage"],
  ["restingMetabolismKcal", "resting_metabolism_kcal"],
  ["waistCm", "waist_cm"],
  ["sleepHours", "sleep_hours"],
  ["disposition", "disposition"],
  ["energy", "energy"],
  ["alcohol", "alcohol"],
  ["offProtocol", "off_protocol"],
  ["sick", "sick"],
  ["notes", "notes"],
] as const

/** Every query is scoped to the one user the repository is built for. */
export class MeasurementRepository {
  private readonly createId: () => string
  private readonly now: () => Date

  constructor(
    private readonly db: D1Database,
    private readonly userId: string,
    options: MeasurementRepositoryOptions = {},
  ) {
    this.createId = options.createId ?? (() => crypto.randomUUID())
    this.now = options.now ?? (() => new Date())
  }

  async create(input: CreateMeasurementInput): Promise<Measurement> {
    const timestamp = this.currentTimestamp()
    const measurement = new Measurement({
      id: this.createId(),
      date: input.date,
      weightKg: input.weightKg,
      bodyFatPercentage: input.bodyFatPercentage ?? null,
      musclePercentage: input.musclePercentage ?? null,
      restingMetabolismKcal: input.restingMetabolismKcal ?? null,
      waistCm: input.waistCm ?? null,
      sleepHours: input.sleepHours ?? null,
      disposition: input.disposition ?? null,
      energy: input.energy ?? null,
      alcohol: input.alcohol ?? null,
      offProtocol: input.offProtocol || null,
      sick: input.sick || null,
      jointPain: recordedJointPain(input.jointPain),
      notes: input.notes ?? null,
      createdAt: timestamp,
      updatedAt: timestamp,
    })

    await this.db.batch([
      this.db
        .prepare(
          `
          INSERT INTO measurements (
            id,
            user_id,
            date,
            weight_kg,
            body_fat_percentage,
            muscle_percentage,
            resting_metabolism_kcal,
            waist_cm,
            sleep_hours,
            disposition,
            energy,
            alcohol,
            off_protocol,
            sick,
            notes,
            created_at,
            updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        )
        .bind(
          measurement.id,
          this.userId,
          measurement.date,
          measurement.weightKg,
          measurement.bodyFatPercentage,
          measurement.musclePercentage,
          measurement.restingMetabolismKcal,
          measurement.waistCm,
          measurement.sleepHours,
          measurement.disposition,
          measurement.energy,
          measurement.alcohol,
          measurement.offProtocol ? 1 : null,
          measurement.sick ? 1 : null,
          measurement.notes,
          measurement.createdAt,
          measurement.updatedAt,
        ),
      ...this.prepareJointPainInserts(measurement.date, measurement.jointPain),
    ])

    return measurement
  }

  async updateByDate(
    date: string,
    input: UpdateMeasurementByDateInput,
  ): Promise<Measurement | null> {
    await this.db.batch([
      this.db
        .prepare(
          `
          UPDATE measurements
          SET
            weight_kg = ?,
            body_fat_percentage = ?,
            muscle_percentage = ?,
            resting_metabolism_kcal = ?,
            waist_cm = ?,
            sleep_hours = ?,
            disposition = ?,
            energy = ?,
            alcohol = ?,
            off_protocol = ?,
            sick = ?,
            notes = ?,
            updated_at = ?
          WHERE user_id = ? AND date = ?
        `,
        )
        .bind(
          input.weightKg,
          input.bodyFatPercentage ?? null,
          input.musclePercentage ?? null,
          input.restingMetabolismKcal ?? null,
          input.waistCm ?? null,
          input.sleepHours ?? null,
          input.disposition ?? null,
          input.energy ?? null,
          input.alcohol ?? null,
          input.offProtocol ? 1 : null,
          input.sick ? 1 : null,
          input.notes ?? null,
          this.currentTimestamp(),
          this.userId,
          date,
        ),
      this.db
        .prepare(
          `
          DELETE FROM measurement_joint_pain
          WHERE measurement_id IN (SELECT id FROM measurements WHERE user_id = ? AND date = ?)
        `,
        )
        .bind(this.userId, date),
      ...this.prepareJointPainInserts(date, recordedJointPain(input.jointPain)),
    ])

    return this.getByDate(date)
  }

  async getByDate(date: string): Promise<Measurement | null> {
    const row = await this.db
      .prepare(
        `
          SELECT ${measurementColumns}
          FROM measurements
          WHERE user_id = ? AND date = ?
        `,
      )
      .bind(this.userId, date)
      .first<MeasurementRow>()

    if (!row) {
      return null
    }

    const [jointPain] = await this.readJointPain([row])

    return mapMeasurementRow(row, jointPain)
  }

  /** The date of the user's oldest record, null when there is none. */
  async firstDate(): Promise<string | null> {
    const row = await this.db
      .prepare("SELECT MIN(date) AS date FROM measurements WHERE user_id = ?")
      .bind(this.userId)
      .first<{ date: string | null }>()

    return row?.date ?? null
  }

  async listDates(): Promise<string[]> {
    const result = await this.db
      .prepare("SELECT date FROM measurements WHERE user_id = ?")
      .bind(this.userId)
      .all<{ date: string }>()

    return result.results.map((row) => row.date)
  }

  /** Writes every row in one D1 batch (a transaction), so a failure leaves the table untouched. */
  async upsertImportedBatch(rows: ImportedMeasurementRow[]): Promise<void> {
    if (rows.length === 0) {
      return
    }

    await this.db.batch(
      rows.flatMap((row) => [
        this.prepareImportedUpsert(row),
        ...this.prepareImportedJointPain(row),
      ]),
    )
  }

  /** Upserts only the joints the file carries, so an empty cell keeps the stored level (ADR 0049, ADR 0058). */
  private prepareImportedJointPain(row: ImportedMeasurementRow) {
    return Object.entries(recordedJointPain(row.fields.jointPain)).map(
      ([joint, level]) =>
        // `AND true` keeps SQLite from reading ON CONFLICT as part of the SELECT's join.
        this.db
          .prepare(
            `
            INSERT INTO measurement_joint_pain (measurement_id, joint, level)
            SELECT id, ?, ? FROM measurements WHERE user_id = ? AND date = ? AND true
            ON CONFLICT(measurement_id, joint) DO UPDATE SET level = excluded.level
          `,
          )
          .bind(joint, level, this.userId, row.date),
    )
  }

  private prepareImportedUpsert(row: ImportedMeasurementRow) {
    const fieldEntries = importableFieldColumns.flatMap(([field, column]) =>
      field in row.fields
        ? [{ column, value: toColumnValue(row.fields[field]) }]
        : [],
    )

    // Without a weight the date already has a record (the importer checks), and the INSERT would violate NOT NULL.
    if (row.weightKg === undefined) {
      const updated = [
        ...fieldEntries.map((entry) => entry.column),
        ...(row.createdAt ? ["created_at"] : []),
        "updated_at",
      ]

      return this.db
        .prepare(
          `UPDATE measurements SET ${updated.map((column) => `${column} = ?`).join(", ")} WHERE user_id = ? AND date = ?`,
        )
        .bind(
          ...fieldEntries.map((entry) => entry.value),
          ...(row.createdAt ? [row.createdAt] : []),
          row.updatedAt,
          this.userId,
          row.date,
        )
    }

    const columns = ["weight_kg", ...fieldEntries.map((entry) => entry.column)]
    const values = [row.weightKg, ...fieldEntries.map((entry) => entry.value)]
    // Overwrite only what the file carries: absent columns and, without a created_at column, the stored creation time stay.
    const updatedColumns = row.createdAt
      ? [...columns, "created_at", "updated_at"]
      : [...columns, "updated_at"]

    return this.db
      .prepare(
        `
          INSERT INTO measurements (id, user_id, date, ${columns.join(", ")}, created_at, updated_at)
          VALUES (${new Array(columns.length + 5).fill("?").join(", ")})
          ON CONFLICT(user_id, date) DO UPDATE SET
            ${updatedColumns.map((column) => `${column} = excluded.${column}`).join(",\n            ")}
        `,
      )
      .bind(
        this.createId(),
        this.userId,
        row.date,
        ...values,
        row.createdAt ?? row.updatedAt,
        row.updatedAt,
      )
  }

  async list(options: ListMeasurementsOptions = {}): Promise<Measurement[]> {
    const whereClauses = ["user_id = ?"]
    const bindings: Array<number | string> = [this.userId]

    if (options.from) {
      whereClauses.push("date >= ?")
      bindings.push(options.from)
    }

    if (options.to) {
      whereClauses.push("date <= ?")
      bindings.push(options.to)
    }

    if (options.before) {
      whereClauses.push("date < ?")
      bindings.push(options.before)
    }

    const whereSql = `WHERE ${whereClauses.join(" AND ")}`
    const limitSql =
      options.limit === undefined
        ? options.offset === undefined
          ? ""
          : "LIMIT -1 OFFSET ?"
        : options.offset === undefined
          ? "LIMIT ?"
          : "LIMIT ? OFFSET ?"

    if (options.limit !== undefined) {
      bindings.push(options.limit)
    }

    if (options.offset !== undefined) {
      bindings.push(options.offset)
    }

    const result = await this.db
      .prepare(
        `
          SELECT ${measurementColumns}
          FROM measurements
          ${whereSql}
          ORDER BY date ${options.order === "asc" ? "ASC" : "DESC"}
          ${limitSql}
        `,
      )
      .bind(...bindings)
      .all<MeasurementRow>()

    const jointPain = await this.readJointPain(result.results)

    return result.results.map((row, index) =>
      mapMeasurementRow(row, jointPain[index]),
    )
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db
      .prepare(
        `
          DELETE FROM measurements
          WHERE id = ? AND user_id = ?
        `,
      )
      .bind(id, this.userId)
      .run()

    return (result.meta.changes ?? 0) > 0
  }

  /** One insert per recorded joint, owned by the measurement of this user and date (user scope goes through the measurement, ADR 0058). */
  private prepareJointPainInserts(date: string, jointPain: JointPain) {
    return Object.entries(jointPain).map(([joint, level]) =>
      this.db
        .prepare(
          `
          INSERT INTO measurement_joint_pain (measurement_id, joint, level)
          SELECT id, ?, ? FROM measurements WHERE user_id = ? AND date = ?
        `,
        )
        .bind(joint, level, this.userId, date),
    )
  }

  /** The joint pain of each row, in the same order, from one query over the rows' date range (not one per row, and below D1's bound-parameter limit). */
  private async readJointPain(rows: MeasurementRow[]): Promise<JointPain[]> {
    if (rows.length === 0) {
      return []
    }

    const dates = rows.map((row) => row.date)
    const result = await this.db
      .prepare(
        `
          SELECT jp.measurement_id, jp.joint, jp.level
          FROM measurement_joint_pain jp
          JOIN measurements m ON m.id = jp.measurement_id
          WHERE m.user_id = ? AND m.date BETWEEN ? AND ?
        `,
      )
      .bind(
        this.userId,
        dates.reduce((a, b) => (a < b ? a : b)),
        dates.reduce((a, b) => (a > b ? a : b)),
      )
      .all<JointPainRow>()
    const byMeasurement = new Map<string, JointPain>()

    for (const row of result.results) {
      const { joint, level } = row
      if (isJointKey(joint)) {
        byMeasurement.set(row.measurement_id, {
          ...byMeasurement.get(row.measurement_id),
          [joint]: level,
        })
      }
    }

    return rows.map((row) => byMeasurement.get(row.id) ?? {})
  }

  private currentTimestamp(): string {
    return this.now().toISOString()
  }
}

/** Flags are stored as 1 or NULL. */
function toColumnValue(value: boolean | number | string | null | undefined) {
  return typeof value === "boolean" ? (value ? 1 : null) : (value ?? null)
}

function mapMeasurementRow(
  row: MeasurementRow,
  jointPain: JointPain = {},
): Measurement {
  return new Measurement({
    id: row.id,
    date: row.date,
    weightKg: row.weight_kg,
    bodyFatPercentage: row.body_fat_percentage,
    musclePercentage: row.muscle_percentage,
    restingMetabolismKcal: row.resting_metabolism_kcal,
    waistCm: row.waist_cm,
    sleepHours: row.sleep_hours,
    disposition: row.disposition,
    energy: row.energy,
    alcohol: row.alcohol,
    offProtocol: row.off_protocol === 1 ? true : null,
    sick: row.sick === 1 ? true : null,
    jointPain,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  })
}
