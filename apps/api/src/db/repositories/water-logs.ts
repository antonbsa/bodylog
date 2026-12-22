import { and, asc, eq, gte, lte, sql } from "drizzle-orm"

import type { WaterLog } from "../../../../../contracts/water"
import { columnsWithout, createDb, type Db } from "../client"
import { waterLogs } from "../schema"

type WaterLogRepositoryOptions = {
  now?: () => Date
}

const logColumns = columnsWithout(waterLogs, "userId", "createdAt")

/** One user's water logs; every statement is scoped to that user. */
export class WaterLogRepository {
  private readonly db: Db
  private readonly now: () => Date

  constructor(
    d1: D1Database,
    private readonly userId: string,
    options: WaterLogRepositoryOptions = {},
  ) {
    this.db = createDb(d1)
    this.now = options.now ?? (() => new Date())
  }

  /** Stores the log unless the id already exists, and returns the stored one: a replay changes nothing, not even the local date. */
  async putOnce(log: WaterLog): Promise<WaterLog> {
    await this.db
      .insert(waterLogs)
      .values({
        ...log,
        userId: this.userId,
        createdAt: this.now().toISOString(),
      })
      .onConflictDoNothing()

    const [stored] = await this.db
      .select(logColumns)
      .from(waterLogs)
      .where(this.owned(log.id))

    return stored
  }

  /** The user's log with this id, or null. */
  async find(id: string): Promise<WaterLog | null> {
    const [row] = await this.db
      .select(logColumns)
      .from(waterLogs)
      .where(this.owned(id))

    return row ?? null
  }

  /** Returns false when the user has no log with this id. */
  async delete(id: string): Promise<boolean> {
    const result = await this.db.delete(waterLogs).where(this.owned(id))

    return result.meta.changes > 0
  }

  /** The logs of one local date, oldest first. */
  async listByDate(date: string): Promise<WaterLog[]> {
    return this.db
      .select(logColumns)
      .from(waterLogs)
      .where(and(eq(waterLogs.userId, this.userId), eq(waterLogs.date, date)))
      .orderBy(asc(waterLogs.loggedAt), asc(waterLogs.id))
  }

  /** The sum of one local date's amounts, negative logs included. */
  async totalByDate(date: string): Promise<number> {
    const [row] = await this.db
      .select({ total: sql<number>`coalesce(sum(${waterLogs.amountMl}), 0)` })
      .from(waterLogs)
      .where(and(eq(waterLogs.userId, this.userId), eq(waterLogs.date, date)))

    return Number(row.total)
  }

  /** Each date's sum within the inclusive range, oldest first; a date with no log is absent. */
  async totalsPerDate({
    from,
    to,
  }: { from?: string; to?: string } = {}): Promise<
    { date: string; totalMl: number }[]
  > {
    return this.db
      .select({
        date: waterLogs.date,
        totalMl: sql<number>`sum(${waterLogs.amountMl})`.mapWith(Number),
      })
      .from(waterLogs)
      .where(
        and(
          eq(waterLogs.userId, this.userId),
          from === undefined ? undefined : gte(waterLogs.date, from),
          to === undefined ? undefined : lte(waterLogs.date, to),
        ),
      )
      .groupBy(waterLogs.date)
      .orderBy(asc(waterLogs.date))
  }

  /** One local date's total and the time of its latest log, null with none. */
  async summaryByDate(
    date: string,
  ): Promise<{ totalMl: number; lastLoggedAt: string | null }> {
    const [row] = await this.db
      .select({
        lastLoggedAt: sql<string | null>`max(${waterLogs.loggedAt})`,
        totalMl: sql<number>`coalesce(sum(${waterLogs.amountMl}), 0)`,
      })
      .from(waterLogs)
      .where(and(eq(waterLogs.userId, this.userId), eq(waterLogs.date, date)))

    return { lastLoggedAt: row.lastLoggedAt, totalMl: Number(row.totalMl) }
  }

  private owned(id: string) {
    return and(eq(waterLogs.id, id), eq(waterLogs.userId, this.userId))
  }
}
