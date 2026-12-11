import { and, eq, isNotNull, sql } from "drizzle-orm"

import type { PushDevice } from "../../../../../contracts/push"
import { createDb, type Db, excluded } from "../client"
import { pushSubscriptions, users } from "../schema"

/** A user with a reminder time and at least one device, as the scheduler reads it. */
export type ReminderCandidate = {
  userId: string
  timeZone: string | null
  reminderTime: string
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

  /** Stores the device's subscription; an endpoint already held by another account moves to `userId`. */
  async upsert(
    userId: string,
    subscription: { endpoint: string; keys: { auth: string; p256dh: string } },
  ): Promise<void> {
    await this.db
      .insert(pushSubscriptions)
      .values({
        id: this.createId(),
        userId,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        createdAt: this.now().toISOString(),
      })
      .onConflictDoUpdate({
        target: pushSubscriptions.endpoint,
        set: {
          userId: excluded(pushSubscriptions.userId),
          p256dh: excluded(pushSubscriptions.p256dh),
          auth: excluded(pushSubscriptions.auth),
        },
      })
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

  /** Every user with a reminder time and a device, across all accounts, one query for the minutely job. */
  async listReminderCandidates(): Promise<ReminderCandidate[]> {
    const rows = await this.db
      .select({
        userId: users.id,
        timeZone: users.timeZone,
        // The WHERE below leaves no NULL reminder time.
        reminderTime: sql<string>`${users.reminderTime}`,
        endpoint: pushSubscriptions.endpoint,
        p256dh: pushSubscriptions.p256dh,
        auth: pushSubscriptions.auth,
      })
      .from(users)
      .innerJoin(pushSubscriptions, eq(pushSubscriptions.userId, users.id))
      .where(isNotNull(users.reminderTime))
      .orderBy(
        users.id,
        pushSubscriptions.createdAt,
        sql`${pushSubscriptions}.rowid`,
      )
    const candidates = new Map<string, ReminderCandidate>()

    for (const row of rows) {
      const candidate = candidates.get(row.userId) ?? {
        devices: [],
        reminderTime: row.reminderTime,
        timeZone: row.timeZone,
        userId: row.userId,
      }

      candidate.devices.push({
        auth: row.auth,
        endpoint: row.endpoint,
        p256dh: row.p256dh,
      })
      candidates.set(row.userId, candidate)
    }

    return [...candidates.values()]
  }
}
