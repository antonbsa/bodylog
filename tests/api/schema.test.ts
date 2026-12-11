import { readdirSync, readFileSync } from "node:fs"
import { DatabaseSync } from "node:sqlite"

import {
  generateSQLiteDrizzleJson,
  generateSQLiteMigration,
} from "drizzle-kit/api"
import { describe, expect, it } from "vitest"

import * as schema from "../../apps/api/src/db/schema"

const migrationsDir = new URL("../../infra/migrations/", import.meta.url)
const metaDir = new URL("meta/", migrationsDir)

type Row = Record<string, string | number | null>

function introspect(db: DatabaseSync) {
  const tables = db
    .prepare(
      "SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all() as { name: string; sql: string }[]

  return tables.map(({ name, sql }) => {
    const indexes = db.prepare(`PRAGMA index_list('${name}')`).all() as Row[]
    const columnsOf = (index: Row) =>
      (db.prepare(`PRAGMA index_info('${index.name}')`).all() as Row[]).map(
        (column) => column.name,
      )
    const unique = indexes.filter(
      (index) => index.unique && !index.partial && index.origin !== "pk",
    )

    return {
      table: name,
      columns: (db.prepare(`PRAGMA table_info('${name}')`).all() as Row[]).map(
        (column) => ({
          name: column.name,
          type: String(column.type).toLowerCase(),
          // drizzle-kit writes NOT NULL on text primary keys, which SQLite leaves nullable; the schema's side is stricter
          notnull: Number(Boolean(column.notnull) || Number(column.pk) > 0),
          pk: column.pk,
        }),
      ),
      foreignKeys: (
        db.prepare(`PRAGMA foreign_key_list('${name}')`).all() as Row[]
      )
        .map((fk) => ({
          table: fk.table,
          from: fk.from,
          to: fk.to,
          onDelete: fk.on_delete,
        }))
        .sort((a, b) => String(a.from).localeCompare(String(b.from))),
      // Auto-created names differ between a table constraint and a unique index, so uniqueness is compared by columns
      uniqueColumnSets: unique
        .map((index) => columnsOf(index).join(","))
        .sort(),
      namedIndexes: indexes
        .filter(
          (index) => index.origin === "c" && (!index.unique || index.partial),
        )
        .map((index) => ({
          name: index.name,
          unique: index.unique,
          partial: index.partial,
          columns: columnsOf(index),
        }))
        .sort((a, b) => String(a.name).localeCompare(String(b.name))),
      hasCheck: /\bCHECK\b/i.test(sql),
    }
  })
}

async function currentSnapshot() {
  return generateSQLiteDrizzleJson(schema, undefined, "snake_case")
}

describe("schema.ts", () => {
  it("builds the same database as the migrations", async () => {
    const fromMigrations = new DatabaseSync(":memory:")

    for (const name of readdirSync(migrationsDir)
      .filter((file) => file.endsWith(".sql"))
      .sort()) {
      fromMigrations.exec(readFileSync(new URL(name, migrationsDir), "utf8"))
    }

    const empty = await generateSQLiteDrizzleJson({}, undefined, "snake_case")
    const statements = await generateSQLiteMigration(
      empty,
      await currentSnapshot(),
    )
    const fromSchema = new DatabaseSync(":memory:")

    for (const statement of statements) {
      fromSchema.exec(statement)
    }

    expect(introspect(fromSchema)).toEqual(introspect(fromMigrations))
  })

  it("has no change left to generate against the latest snapshot", async () => {
    const latest = readdirSync(metaDir)
      .filter((file) => file.endsWith("_snapshot.json"))
      .sort()
      .at(-1)!
    const snapshot = JSON.parse(readFileSync(new URL(latest, metaDir), "utf8"))

    expect(
      await generateSQLiteMigration(snapshot, await currentSnapshot()),
    ).toEqual([])
  })
})
