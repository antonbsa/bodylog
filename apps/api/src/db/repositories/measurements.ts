import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  lt,
  lte,
  min,
  sql,
} from "drizzle-orm"
import type { BatchItem } from "drizzle-orm/batch"

import { isJointKey, recordedJointPain } from "../../../../../domain/joints"
import type {
  JointPain,
  Measurement,
} from "../../../../../contracts/measurements"
import type {
  CreateMeasurementInput,
  ImportedMeasurementRow,
  UpdateMeasurementByDateInput,
} from "../../types"
import { columnsWithout, createDb, type Db, excluded } from "../client"
import { measurementJointPain, measurements } from "../schema"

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

// The owner stays out of the response.
const selectedColumns = columnsWithout(measurements, "userId")

type MeasurementRow = Omit<typeof measurements.$inferSelect, "userId">
type MeasurementInsert = typeof measurements.$inferInsert
type Statement = BatchItem<"sqlite">

// Every optional column is importable; the weight, the keys and the timestamps are set by the importer.
const importableColumns = columnsWithout(
  measurements,
  "id",
  "userId",
  "date",
  "weightKg",
  "createdAt",
  "updatedAt",
)
const importableFields = Object.keys(
  importableColumns,
) as (keyof typeof importableColumns)[]

/** Every query is scoped to the one user the repository is built for. */
export class MeasurementRepository {
  private readonly createId: () => string
  private readonly db: Db
  private readonly now: () => Date

  constructor(
    d1: D1Database,
    private readonly userId: string,
    options: MeasurementRepositoryOptions = {},
  ) {
    this.db = createDb(d1)
    this.createId = options.createId ?? (() => crypto.randomUUID())
    this.now = options.now ?? (() => new Date())
  }

  async create(input: CreateMeasurementInput): Promise<Measurement> {
    const timestamp = this.currentTimestamp()
    const row: MeasurementRow = {
      id: this.createId(),
      date: input.date,
      ...toColumns(input),
      createdAt: timestamp,
      updatedAt: timestamp,
    }
    const jointPain = recordedJointPain(input.jointPain)

    await this.db.batch([
      this.db.insert(measurements).values({ ...row, userId: this.userId }),
      ...this.jointPainInserts(row.date, jointPain),
    ])

    return mapMeasurementRow(row, jointPain)
  }

  async updateByDate(
    date: string,
    input: UpdateMeasurementByDateInput,
  ): Promise<Measurement | null> {
    await this.db.batch([
      this.db
        .update(measurements)
        .set({ ...toColumns(input), updatedAt: this.currentTimestamp() })
        .where(this.ownedOn(date)),
      this.db
        .delete(measurementJointPain)
        .where(
          inArray(
            measurementJointPain.measurementId,
            this.db
              .select({ id: measurements.id })
              .from(measurements)
              .where(this.ownedOn(date)),
          ),
        ),
      ...this.jointPainInserts(date, recordedJointPain(input.jointPain)),
    ])

    return this.getByDate(date)
  }

  async getByDate(date: string): Promise<Measurement | null> {
    const [row] = await this.db
      .select(selectedColumns)
      .from(measurements)
      .where(this.ownedOn(date))

    if (!row) {
      return null
    }

    const [jointPain] = await this.readJointPain([row])

    return mapMeasurementRow(row, jointPain)
  }

  /** The date of the user's oldest record, null when there is none. */
  async firstDate(): Promise<string | null> {
    const [row] = await this.db
      .select({ date: min(measurements.date) })
      .from(measurements)
      .where(eq(measurements.userId, this.userId))

    return row?.date ?? null
  }

  /** The weight of the user's latest record, null when there is none. */
  async latestWeightKg(): Promise<number | null> {
    const [row] = await this.db
      .select({ weightKg: measurements.weightKg })
      .from(measurements)
      .where(eq(measurements.userId, this.userId))
      .orderBy(desc(measurements.date))
      .limit(1)

    return row?.weightKg ?? null
  }

  async listDates(): Promise<string[]> {
    const rows = await this.db
      .select({ date: measurements.date })
      .from(measurements)
      .where(eq(measurements.userId, this.userId))

    return rows.map((row) => row.date)
  }

  /** Writes every row in one D1 batch (a transaction), so a failure leaves the table untouched. */
  async upsertImportedBatch(rows: ImportedMeasurementRow[]): Promise<void> {
    if (rows.length === 0) {
      return
    }

    const [first, ...rest] = rows.flatMap((row) => [
      this.importedUpsert(row),
      ...this.importedJointPain(row),
    ])

    await this.db.batch([first, ...rest])
  }

  /** Upserts only the joints the file carries, so an empty cell keeps the stored level (ADR 0049, ADR 0058). */
  private importedJointPain(row: ImportedMeasurementRow) {
    return Object.entries(recordedJointPain(row.fields.jointPain)).map(
      ([joint, level]) =>
        this.jointPainInsert(row.date, joint, level, true).onConflictDoUpdate({
          target: [
            measurementJointPain.measurementId,
            measurementJointPain.joint,
          ],
          set: { level: excluded(measurementJointPain.level) },
        }),
    )
  }

  private importedUpsert(row: ImportedMeasurementRow): Statement {
    const fields = Object.fromEntries(
      importableFields.flatMap((field) =>
        field in row.fields ? [[field, toColumnValue(row.fields[field])]] : [],
      ),
    ) as Partial<MeasurementInsert>

    // Without a weight the date already has a record (the importer checks), and the INSERT would violate NOT NULL.
    if (row.weightKg === undefined) {
      return this.db
        .update(measurements)
        .set({
          ...fields,
          ...(row.createdAt ? { createdAt: row.createdAt } : {}),
          updatedAt: row.updatedAt,
        })
        .where(this.ownedOn(row.date))
    }

    // Overwrite only what the file carries: absent columns and, without a created_at column, the stored creation time stay.
    const carried = {
      weightKg: row.weightKg,
      ...fields,
      ...(row.createdAt ? { createdAt: row.createdAt } : {}),
      updatedAt: row.updatedAt,
    }

    return this.db
      .insert(measurements)
      .values({
        id: this.createId(),
        userId: this.userId,
        date: row.date,
        createdAt: row.updatedAt,
        ...carried,
      })
      .onConflictDoUpdate({
        target: [measurements.userId, measurements.date],
        set: Object.fromEntries(
          Object.keys(carried).map((field) => [
            field,
            excluded(measurements[field as keyof typeof carried]),
          ]),
        ),
      })
  }

  async list(options: ListMeasurementsOptions = {}): Promise<Measurement[]> {
    let query = this.db
      .select(selectedColumns)
      .from(measurements)
      .where(
        and(
          eq(measurements.userId, this.userId),
          options.from ? gte(measurements.date, options.from) : undefined,
          options.to ? lte(measurements.date, options.to) : undefined,
          options.before ? lt(measurements.date, options.before) : undefined,
        ),
      )
      .orderBy(
        options.order === "asc"
          ? asc(measurements.date)
          : desc(measurements.date),
      )
      .$dynamic()

    // SQLite takes OFFSET only after a LIMIT, and Drizzle drops a negative one, so "no limit" is the largest safe integer.
    if (options.limit !== undefined || options.offset !== undefined) {
      query = query.limit(options.limit ?? Number.MAX_SAFE_INTEGER)
    }

    if (options.offset !== undefined) {
      query = query.offset(options.offset)
    }

    const result = await query
    const jointPain = await this.readJointPain(result)

    return result.map((row, index) => mapMeasurementRow(row, jointPain[index]))
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db
      .delete(measurements)
      .where(and(eq(measurements.id, id), eq(measurements.userId, this.userId)))

    return (result.meta.changes ?? 0) > 0
  }

  private ownedOn(date: string) {
    return and(
      eq(measurements.userId, this.userId),
      eq(measurements.date, date),
    )
  }

  /** One insert per recorded joint, owned by the measurement of this user and date (user scope goes through the measurement, ADR 0058). */
  private jointPainInserts(date: string, jointPain: JointPain) {
    return Object.entries(jointPain).map(([joint, level]) =>
      this.jointPainInsert(date, joint, level),
    )
  }

  /** `AND true` keeps SQLite from reading a following ON CONFLICT as part of the SELECT's join. */
  private jointPainInsert(
    date: string,
    joint: string,
    level: number,
    forUpsert = false,
  ) {
    return this.db.insert(measurementJointPain).select(
      this.db
        .select({
          measurementId: measurements.id,
          joint: sql<string>`${joint}`.as("joint"),
          level: sql<number>`${level}`.as("level"),
        })
        .from(measurements)
        .where(and(this.ownedOn(date), forUpsert ? sql`true` : undefined)),
    )
  }

  /** The joint pain of each row, in the same order, from one query over the rows' date range (not one per row, and below D1's bound-parameter limit). */
  private async readJointPain(rows: MeasurementRow[]): Promise<JointPain[]> {
    if (rows.length === 0) {
      return []
    }

    const dates = rows.map((row) => row.date)
    const result = await this.db
      .select({
        measurementId: measurementJointPain.measurementId,
        joint: measurementJointPain.joint,
        level: measurementJointPain.level,
      })
      .from(measurementJointPain)
      .innerJoin(
        measurements,
        eq(measurements.id, measurementJointPain.measurementId),
      )
      .where(
        and(
          eq(measurements.userId, this.userId),
          gte(
            measurements.date,
            dates.reduce((a, b) => (a < b ? a : b)),
          ),
          lte(
            measurements.date,
            dates.reduce((a, b) => (a > b ? a : b)),
          ),
        ),
      )
    const byMeasurement = new Map<string, JointPain>()

    for (const { joint, level, measurementId } of result) {
      if (isJointKey(joint)) {
        byMeasurement.set(measurementId, {
          ...byMeasurement.get(measurementId),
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

/**
 * Every column a create or an update writes. Requiring all of them means a field added to one write path can't be forgotten in the other:
 * a partial `.set()` would compile and leave the field frozen on edit.
 */
type WrittenColumns = Required<
  Omit<MeasurementRow, "id" | "date" | "createdAt" | "updatedAt">
>

function toColumns(input: UpdateMeasurementByDateInput): WrittenColumns {
  return {
    weightKg: input.weightKg,
    bodyFatPercentage: input.bodyFatPercentage ?? null,
    musclePercentage: input.musclePercentage ?? null,
    restingMetabolismKcal: input.restingMetabolismKcal ?? null,
    waistCm: input.waistCm ?? null,
    sleepHours: input.sleepHours ?? null,
    disposition: input.disposition ?? null,
    energy: input.energy ?? null,
    alcohol: input.alcohol ?? null,
    offProtocol: toFlag(input.offProtocol),
    sick: toFlag(input.sick),
    notes: input.notes ?? null,
  }
}

/** Flags are stored as 1 or NULL. */
function toFlag(value: boolean | null | undefined) {
  return value ? 1 : null
}

function toColumnValue(value: boolean | number | string | null | undefined) {
  return typeof value === "boolean" ? toFlag(value) : (value ?? null)
}

function mapMeasurementRow(
  row: MeasurementRow,
  jointPain: JointPain = {},
): Measurement {
  return {
    ...row,
    offProtocol: row.offProtocol === 1 ? true : null,
    sick: row.sick === 1 ? true : null,
    jointPain,
  }
}
