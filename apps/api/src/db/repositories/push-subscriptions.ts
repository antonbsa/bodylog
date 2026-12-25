import { and, eq, isNotNull, sql } from "drizzle-orm"

import type { Language } from "../../../../../domain/language"
import type { LengthUnit, WeightUnit } from "../../../../../domain/units"
import type {
  PushDevice,
  PushSubscriptionRequest,
  PushSubscriptionResponse,
} from "../../../../../contracts/push"
import { createDb, type Db, excluded } from "../client"
import { pushSubscriptions, users, waterContainers } from "../schema"

/** A user with a reminder time and at least one device with the daily reminder on. */
export type ReminderCandidate = {
  userId: string
  timeZone: string | null
  language: Language
  reminderTime: string
  devices: PushDevice[]
}

/** A user with Water set up and at least one device with the water reminder on. */
export type WaterReminderCandidate = {
  userId: string
  timeZone: string | null
  language: Language
  reminderTime: string | null
  targetMl: number
  stopTime: string
  defaultContainerMl: number
  defaultContainerName: string
  devices: PushDevice[]
}

/** A user with at least one device with the weekly summary on. */
export type WeeklySummaryCandidate = {
  userId: string
  timeZone: string | null
  language: Language
  weightUnit: WeightUnit
  lengthUnit: LengthUnit
  devices: PushDevice[]
}

type PushSubscriptionRepositoryOptions = {
  createId?: () => string
  now?: () => Date
}

/** Device push subscriptions; the scheduler's cleanup is the only unscoped statement. */
export class PushSubscriptionRepository {
  private readonly createId: () => string
  private readonly db: Db
  private readonly now: () => Date

  constructor(d1: D1Database, options: PushSubscriptionRepositoryOptions = {}) {
    this.db = createDb(d1)
    this.createId = options.createId ?? (() => crypto.randomUUID())
    this.now = options.now ?? (() => new Date())
  }

  /**
   * Stores the device's subscription and returns its flags, deleting the row when all end up off.
   * An endpoint already held by another account moves to `userId`.
   */
  async upsert(
    userId: string,
    subscription: PushSubscriptionRequest,
  ): Promise<PushSubscriptionResponse> {
    const { dailyReminder, waterReminder, weeklySummary } = subscription
    const save = this.db
      .insert(pushSubscriptions)
      .values({
        id: this.createId(),
        userId,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        createdAt: this.now().toISOString(),
        dailyReminder:
          dailyReminder ??
          (waterReminder === undefined && weeklySummary === undefined),
        waterReminder: waterReminder ?? false,
        weeklySummary: weeklySummary ?? false,
      })
      .onConflictDoUpdate({
        target: pushSubscriptions.endpoint,
        set: {
          userId: excluded(pushSubscriptions.userId),
          p256dh: excluded(pushSubscriptions.p256dh),
          auth: excluded(pushSubscriptions.auth),
          // Drizzle skips undefined, so an absent flag keeps the stored one.
          dailyReminder,
          waterReminder,
          weeklySummary,
        },
      })
      .returning({
        dailyReminder: pushSubscriptions.dailyReminder,
        waterReminder: pushSubscriptions.waterReminder,
        weeklySummary: pushSubscriptions.weeklySummary,
      })
    // One transaction, so no other request sees or changes a row with all of them off.
    const [[flags]] = await this.db.batch([
      save,
      this.db
        .delete(pushSubscriptions)
        .where(
          and(
            eq(pushSubscriptions.userId, userId),
            eq(pushSubscriptions.endpoint, subscription.endpoint),
            eq(pushSubscriptions.dailyReminder, false),
            eq(pushSubscriptions.waterReminder, false),
            eq(pushSubscriptions.weeklySummary, false),
          ),
        ),
    ])

    return flags
  }

  /** Removes the user's own row for the endpoint; another account's row is never touched. */
  async deleteForUser(userId: string, endpoint: string): Promise<void> {
    await this.db
      .delete(pushSubscriptions)
      .where(
        and(
          eq(pushSubscriptions.userId, userId),
          eq(pushSubscriptions.endpoint, endpoint),
        ),
      )
  }

  /** Removes the endpoint whoever owns it, for a push service that says it is gone (404/410). */
  async deleteByEndpoint(endpoint: string): Promise<void> {
    await this.db
      .delete(pushSubscriptions)
      .where(eq(pushSubscriptions.endpoint, endpoint))
  }

  /** Every user with a reminder time and a device with the daily reminder on, across all accounts, one query for the minutely job. */
  async listReminderCandidates(): Promise<ReminderCandidate[]> {
    const rows = await this.db
      .select({
        userId: users.id,
        timeZone: users.timeZone,
        language: users.language,
        // The WHERE below leaves no NULL reminder time.
        reminderTime: sql<string>`${users.reminderTime}`,
        ...deviceColumns,
      })
      .from(users)
      .innerJoin(pushSubscriptions, eq(pushSubscriptions.userId, users.id))
      .where(
        and(
          isNotNull(users.reminderTime),
          eq(pushSubscriptions.dailyReminder, true),
        ),
      )
      .orderBy(...deviceOrder)

    return groupByUser(rows)
  }

  /** Every user with Water on and a device with the water reminder on, across all accounts, one query for the job. */
  async listWaterReminderCandidates(): Promise<WaterReminderCandidate[]> {
    const rows = await this.db
      .select({
        userId: users.id,
        timeZone: users.timeZone,
        language: users.language,
        reminderTime: users.reminderTime,
        // The WHERE below leaves no NULL target or stop time.
        targetMl: sql<number>`${users.waterTargetMl}`,
        stopTime: sql<string>`${users.waterStopTime}`,
        defaultContainerMl: waterContainers.capacityMl,
        defaultContainerName: waterContainers.name,
        ...deviceColumns,
      })
      .from(users)
      .innerJoin(pushSubscriptions, eq(pushSubscriptions.userId, users.id))
      .innerJoin(
        waterContainers,
        and(
          eq(waterContainers.userId, users.id),
          eq(waterContainers.isDefault, true),
        ),
      )
      .where(
        and(
          eq(users.waterEnabled, true),
          isNotNull(users.waterTargetMl),
          isNotNull(users.waterStopTime),
          eq(pushSubscriptions.waterReminder, true),
        ),
      )
      .orderBy(...deviceOrder)

    return groupByUser(rows)
  }

  /** Every user with a device with the weekly summary on, across all accounts, one query for the job. */
  async listWeeklySummaryCandidates(): Promise<WeeklySummaryCandidate[]> {
    const rows = await this.db
      .select({
        userId: users.id,
        timeZone: users.timeZone,
        language: users.language,
        weightUnit: users.weightUnit,
        lengthUnit: users.lengthUnit,
        ...deviceColumns,
      })
      .from(users)
      .innerJoin(pushSubscriptions, eq(pushSubscriptions.userId, users.id))
      .where(eq(pushSubscriptions.weeklySummary, true))
      .orderBy(...deviceOrder)

    return groupByUser(rows)
  }
}

const deviceColumns = {
  endpoint: pushSubscriptions.endpoint,
  p256dh: pushSubscriptions.p256dh,
  auth: pushSubscriptions.auth,
}

const deviceOrder = [
  users.id,
  pushSubscriptions.createdAt,
  sql`${pushSubscriptions}.rowid`,
]

/** Folds one row per device into one entry per user with its devices. */
function groupByUser<Row extends PushDevice & { userId: string }>(rows: Row[]) {
  const candidates = new Map<
    string,
    Omit<Row, keyof PushDevice> & { devices: PushDevice[] }
  >()

  for (const { auth, endpoint, p256dh, ...user } of rows) {
    const candidate = candidates.get(user.userId) ?? { ...user, devices: [] }

    candidate.devices.push({ auth, endpoint, p256dh })
    candidates.set(user.userId, candidate)
  }

  return [...candidates.values()]
}
