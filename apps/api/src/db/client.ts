import { getTableColumns, sql } from "drizzle-orm"
import { toSnakeCase } from "drizzle-orm/casing"
import { drizzle } from "drizzle-orm/d1"
import type { SQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core"

export function createDb(d1: D1Database) {
  return drizzle(d1, { casing: "snake_case" })
}

export type Db = ReturnType<typeof createDb>

/** The column's name in the database, unqualified; Drizzle renders `table.column` or the camelCase key where SQL needs the bare snake_case name. */
export function columnName(column: SQLiteColumn) {
  return sql.identifier(toSnakeCase(column.name))
}

/** The value an INSERT proposed for `column`, for `ON CONFLICT DO UPDATE`. */
export function excluded(column: SQLiteColumn) {
  return sql`excluded.${columnName(column)}`
}

/** The table's columns minus `keys`, as a selection: what a read returns without the owner, timestamps or secrets. */
export function columnsWithout<
  Table extends SQLiteTable,
  Key extends keyof Table["_"]["columns"],
>(table: Table, ...keys: Key[]) {
  return Object.fromEntries(
    Object.entries(getTableColumns(table)).filter(
      ([key]) => !(keys as string[]).includes(key),
    ),
  ) as Omit<Table["_"]["columns"], Key>
}
