import { and, asc, count, desc, eq, ne } from "drizzle-orm"

import type { WaterContainer } from "../../../../../contracts/water"
import { columnsWithout, createDb, type Db } from "../client"
import { waterContainers } from "../schema"

type WaterContainerRepositoryOptions = {
  createId?: () => string
  now?: () => Date
}

const containerColumns = columnsWithout(
  waterContainers,
  "userId",
  "createdAt",
  "updatedAt",
)

/** One user's containers; every statement is scoped to that user. Count, name and default rules live in the water service. */
export class WaterContainerRepository {
  private readonly createId: () => string
  private readonly db: Db
  private readonly now: () => Date

  constructor(
    d1: D1Database,
    private readonly userId: string,
    options: WaterContainerRepositoryOptions = {},
  ) {
    this.db = createDb(d1)
    this.createId = options.createId ?? (() => crypto.randomUUID())
    this.now = options.now ?? (() => new Date())
  }

  /** The default first, then the smallest capacity. */
  async list(): Promise<WaterContainer[]> {
    return this.db
      .select(containerColumns)
      .from(waterContainers)
      .where(eq(waterContainers.userId, this.userId))
      .orderBy(
        desc(waterContainers.isDefault),
        asc(waterContainers.capacityMl),
        asc(waterContainers.name),
      )
  }

  async count(): Promise<number> {
    const [row] = await this.db
      .select({ total: count() })
      .from(waterContainers)
      .where(eq(waterContainers.userId, this.userId))

    return row?.total ?? 0
  }

  async get(id: string): Promise<WaterContainer | null> {
    const [row] = await this.db
      .select(containerColumns)
      .from(waterContainers)
      .where(this.owned(id))

    return row ?? null
  }

  async insert(input: {
    name: string
    capacityMl: number
    isDefault: boolean
  }): Promise<WaterContainer> {
    const created = { ...input, id: this.createId() }
    const timestamp = this.now().toISOString()

    await this.db.insert(waterContainers).values({
      ...created,
      userId: this.userId,
      createdAt: timestamp,
      updatedAt: timestamp,
    })

    return created
  }

  async update(
    id: string,
    update: { name?: string; capacityMl?: number },
  ): Promise<WaterContainer | null> {
    const [row] = await this.db
      .update(waterContainers)
      .set({ ...update, updatedAt: this.now().toISOString() })
      .where(this.owned(id))
      .returning(containerColumns)

    return row ?? null
  }

  /** Moves the default to `id` in one batch, so there is never a moment with two defaults. */
  async setDefault(id: string): Promise<void> {
    const timestamp = this.now().toISOString()

    await this.db.batch([
      this.db
        .update(waterContainers)
        .set({ isDefault: false, updatedAt: timestamp })
        .where(
          and(
            eq(waterContainers.userId, this.userId),
            ne(waterContainers.id, id),
          ),
        ),
      this.db
        .update(waterContainers)
        .set({ isDefault: true, updatedAt: timestamp })
        .where(this.owned(id)),
    ])
  }

  /** Deletes `id`, and makes `promoteId` the default in the same batch when the deleted one was. */
  async delete(id: string, promoteId: string | null): Promise<void> {
    const remove = this.db.delete(waterContainers).where(this.owned(id))

    if (promoteId === null) {
      await remove

      return
    }

    await this.db.batch([
      remove,
      this.db
        .update(waterContainers)
        .set({ isDefault: true, updatedAt: this.now().toISOString() })
        .where(this.owned(promoteId)),
    ])
  }

  private owned(id: string) {
    return and(
      eq(waterContainers.id, id),
      eq(waterContainers.userId, this.userId),
    )
  }
}
