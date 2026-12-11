import { mapUserRow, USER_COLUMNS, type User, type UserRow } from "./users"

export type SessionRecord = {
  idHash: string
  userId: string
  expiresAt: string
  maxExpiresAt: string
  createdAt: string
}

type SessionRow = {
  id_hash: string
  user_id: string
  expires_at: string
  max_expires_at: string
  created_at: string
}

export class SessionRepository {
  private readonly db: D1Database

  constructor(db: D1Database) {
    this.db = db
  }

  async create(session: SessionRecord): Promise<void> {
    await this.db
      .prepare(
        "INSERT INTO sessions (id_hash, user_id, expires_at, max_expires_at, created_at) VALUES (?, ?, ?, ?, ?)",
      )
      .bind(
        session.idHash,
        session.userId,
        session.expiresAt,
        session.maxExpiresAt,
        session.createdAt,
      )
      .run()
  }

  async getByIdHash(idHash: string): Promise<SessionRecord | null> {
    const row = await this.db
      .prepare(
        "SELECT id_hash, user_id, expires_at, max_expires_at, created_at FROM sessions WHERE id_hash = ?",
      )
      .bind(idHash)
      .first<SessionRow>()

    return row ? mapSessionRow(row) : null
  }

  /** The session and its owner in one statement; null when the session or its user is missing. */
  async getWithUserByIdHash(
    idHash: string,
  ): Promise<{ session: SessionRecord; user: User } | null> {
    const userColumns = USER_COLUMNS.split(", ")
      .map((column) => `u.${column}`)
      .join(", ")
    const row = await this.db
      .prepare(
        `SELECT s.id_hash, s.user_id, s.expires_at, s.max_expires_at, s.created_at, ${userColumns} FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id_hash = ?`,
      )
      .bind(idHash)
      .first<SessionRow & UserRow>()

    return row ? { session: mapSessionRow(row), user: mapUserRow(row) } : null
  }

  async updateExpiresAt(idHash: string, expiresAt: string): Promise<void> {
    await this.db
      .prepare("UPDATE sessions SET expires_at = ? WHERE id_hash = ?")
      .bind(expiresAt, idHash)
      .run()
  }

  async delete(idHash: string): Promise<void> {
    await this.db
      .prepare("DELETE FROM sessions WHERE id_hash = ?")
      .bind(idHash)
      .run()
  }

  /** `now` is an ISO timestamp; stored timestamps share its format, so text order is time order. */
  async deleteExpired(now: string): Promise<void> {
    await this.db
      .prepare("DELETE FROM sessions WHERE expires_at <= ?")
      .bind(now)
      .run()
  }
}

function mapSessionRow(row: SessionRow): SessionRecord {
  return {
    idHash: row.id_hash,
    userId: row.user_id,
    expiresAt: row.expires_at,
    maxExpiresAt: row.max_expires_at,
    createdAt: row.created_at,
  }
}
