import { sql } from "drizzle-orm"
import { toSnakeCase } from "drizzle-orm/casing"
import { drizzle } from "drizzle-orm/d1"
import type { SQLiteColumn } from "drizzle-orm/sqlite-core"

export function createDb(d1: D1Database) {
  return drizzle(d1, { casing: "snake_case" })
}

export type Db = ReturnType<typeof createDb>

/** The value an INSERT proposed for `column`, for `ON CONFLICT DO UPDATE`; Drizzle renders `excluded.<column>` with the camelCase key otherwise. */
export function excluded(column: SQLiteColumn) {
  return sql`excluded.${sql.identifier(toSnakeCase(column.name))}`
}
