import { eq, getTableColumns, lte } from "drizzle-orm"

import { createDb, type Db } from "../client"
import { sessions, users } from "../schema"
import { mapUserRow, type User, userColumns } from "./users"

export type SessionRecord = typeof sessions.$inferSelect

export class SessionRepository {
  private readonly db: Db

  constructor(d1: D1Database) {
    this.db = createDb(d1)
  }

  async create(session: SessionRecord): Promise<void> {
    await this.db.insert(sessions).values(session)
  }

  async getByIdHash(idHash: string): Promise<SessionRecord | null> {
    const [row] = await this.db
      .select()
      .from(sessions)
      .where(eq(sessions.idHash, idHash))

    return row ?? null
  }

  /** The session and its owner in one statement; null when the session or its user is missing. */
  async getWithUserByIdHash(
    idHash: string,
  ): Promise<{ session: SessionRecord; user: User } | null> {
    const [row] = await this.db
      .select({ session: getTableColumns(sessions), user: userColumns })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(eq(sessions.idHash, idHash))

    return row ? { session: row.session, user: mapUserRow(row.user) } : null
  }

  async updateExpiresAt(idHash: string, expiresAt: string): Promise<void> {
    await this.db
      .update(sessions)
      .set({ expiresAt })
      .where(eq(sessions.idHash, idHash))
  }

  async delete(idHash: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.idHash, idHash))
  }

  /** `now` is an ISO timestamp; stored timestamps share its format, so text order is time order. */
  async deleteExpired(now: string): Promise<void> {
    await this.db.delete(sessions).where(lte(sessions.expiresAt, now))
  }
}
