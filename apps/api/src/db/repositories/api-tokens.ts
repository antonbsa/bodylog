import { and, count, eq, sql } from "drizzle-orm"

import type { ApiTokenSummary } from "../../../../../contracts/api-tokens"
import { columnName, createDb, type Db } from "../client"
import { apiTokens } from "../schema"

export type NewApiToken = {
  name: string
  tokenHash: string
  lastFour: string
}

export type CreateApiTokenResult =
  | { created: true; token: ApiTokenSummary }
  | { created: false; reason: "limit-reached" | "duplicate-name" }

type ApiTokenRepositoryOptions = {
  createId?: () => string
  now?: () => Date
}

/** One user's personal API tokens; every statement is scoped to that user. */
export class ApiTokenRepository {
  private readonly createId: () => string
  private readonly db: Db
  private readonly now: () => Date

  constructor(
    d1: D1Database,
    private readonly userId: string,
    options: ApiTokenRepositoryOptions = {},
  ) {
    this.db = createDb(d1)
    this.createId = options.createId ?? (() => crypto.randomUUID())
    this.now = options.now ?? (() => new Date())
  }

  async list(): Promise<ApiTokenSummary[]> {
    return this.db
      .select({
        createdAt: apiTokens.createdAt,
        id: apiTokens.id,
        lastFour: apiTokens.lastFour,
        lastUsedAt: apiTokens.lastUsedAt,
        name: apiTokens.name,
      })
      .from(apiTokens)
      .where(eq(apiTokens.userId, this.userId))
      .orderBy(apiTokens.createdAt, sql`rowid`)
  }

  /** Inserts only while the user is under `maxTokens` and has no token with this name, in one statement so concurrent creates can't pass the limit. */
  async create(
    token: NewApiToken,
    maxTokens: number,
  ): Promise<CreateApiTokenResult> {
    const id = this.createId()
    const createdAt = this.now().toISOString()
    const columns = sql.join(
      [
        apiTokens.id,
        apiTokens.userId,
        apiTokens.name,
        apiTokens.tokenHash,
        apiTokens.lastFour,
        apiTokens.createdAt,
      ].map(columnName),
      sql`, `,
    )
    const result = await this.db.run(
      sql`INSERT INTO ${apiTokens} (${columns})
         SELECT ${id}, ${this.userId}, ${token.name}, ${token.tokenHash}, ${token.lastFour}, ${createdAt}
         WHERE (SELECT COUNT(*) FROM ${apiTokens} WHERE ${apiTokens.userId} = ${this.userId}) < ${maxTokens}
           AND NOT EXISTS (SELECT 1 FROM ${apiTokens} WHERE ${apiTokens.userId} = ${this.userId} AND ${apiTokens.name} = ${token.name})`,
    )

    if (result.meta.changes === 1) {
      return {
        created: true,
        token: {
          createdAt,
          id,
          lastFour: token.lastFour,
          lastUsedAt: null,
          name: token.name,
        },
      }
    }

    const [owned] = await this.db
      .select({ count: count() })
      .from(apiTokens)
      .where(eq(apiTokens.userId, this.userId))

    return {
      created: false,
      reason:
        (owned?.count ?? 0) >= maxTokens ? "limit-reached" : "duplicate-name",
    }
  }

  /** Returns false when the user has no token with this id. */
  async delete(id: string): Promise<boolean> {
    const result = await this.db
      .delete(apiTokens)
      .where(and(eq(apiTokens.id, id), eq(apiTokens.userId, this.userId)))

    return result.meta.changes > 0
  }
}

/** Marks the token with this hash as used now and returns its owner, or null when no token matches (unknown or revoked). */
export async function recordApiTokenUse(
  d1: D1Database,
  tokenHash: string,
  usedAt: Date,
): Promise<string | null> {
  const [row] = await createDb(d1)
    .update(apiTokens)
    .set({ lastUsedAt: usedAt.toISOString() })
    .where(eq(apiTokens.tokenHash, tokenHash))
    .returning({ userId: apiTokens.userId })

  return row?.userId ?? null
}
