import type { PushSubscriptionRequest } from "../../../../../types/push"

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
    subscription: PushSubscriptionRequest,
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
}
