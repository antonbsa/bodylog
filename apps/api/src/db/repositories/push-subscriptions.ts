import type { PushDevice } from "../../../../../contracts/push"

/** A user with a reminder time and at least one device, as the scheduler reads it. */
export type ReminderCandidate = {
  userId: string
  timeZone: string | null
  reminderTime: string
  devices: PushDevice[]
}

type CandidateRow = {
  user_id: string
  time_zone: string | null
  reminder_time: string
  endpoint: string
  p256dh: string
  auth: string
}

type PushSubscriptionRepositoryOptions = {
  createId?: () => string
  now?: () => Date
}

/** Device push subscriptions; the scheduler's cleanup is the only unscoped statement. */
export class PushSubscriptionRepository {
  private readonly createId: () => string
  private readonly now: () => Date

  constructor(
    private readonly db: D1Database,
    options: PushSubscriptionRepositoryOptions = {},
  ) {
    this.createId = options.createId ?? (() => crypto.randomUUID())
    this.now = options.now ?? (() => new Date())
  }

  /** Stores the device's subscription; an endpoint already held by another account moves to `userId`. */
  async upsert(
    userId: string,
    subscription: { endpoint: string; keys: { auth: string; p256dh: string } },
  ): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (endpoint) DO UPDATE SET
           user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`,
      )
      .bind(
        this.createId(),
        userId,
        subscription.endpoint,
        subscription.keys.p256dh,
        subscription.keys.auth,
        this.now().toISOString(),
      )
      .run()
  }

  /** Removes the user's own row for the endpoint; another account's row is never touched. */
  async deleteForUser(userId: string, endpoint: string): Promise<void> {
    await this.db
      .prepare(
        "DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?",
      )
      .bind(userId, endpoint)
      .run()
  }

  /** Removes the endpoint whoever owns it, for a push service that says it is gone (404/410). */
  async deleteByEndpoint(endpoint: string): Promise<void> {
    await this.db
      .prepare("DELETE FROM push_subscriptions WHERE endpoint = ?")
      .bind(endpoint)
      .run()
  }

  /** Every user with a reminder time and a device, across all accounts, one query for the minutely job. */
  async listReminderCandidates(): Promise<ReminderCandidate[]> {
    const { results } = await this.db
      .prepare(
        `SELECT u.id AS user_id, u.time_zone, u.reminder_time, s.endpoint, s.p256dh, s.auth
         FROM users u JOIN push_subscriptions s ON s.user_id = u.id
         WHERE u.reminder_time IS NOT NULL
         ORDER BY u.id, s.created_at, s.rowid`,
      )
      .all<CandidateRow>()
    const candidates = new Map<string, ReminderCandidate>()

    for (const row of results) {
      const candidate = candidates.get(row.user_id) ?? {
        devices: [],
        reminderTime: row.reminder_time,
        timeZone: row.time_zone,
        userId: row.user_id,
      }

      candidate.devices.push({
        auth: row.auth,
        endpoint: row.endpoint,
        p256dh: row.p256dh,
      })
      candidates.set(row.user_id, candidate)
    }

    return [...candidates.values()]
  }
}
