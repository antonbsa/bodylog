import { readdirSync, readFileSync } from "node:fs"
import { DatabaseSync } from "node:sqlite"
import { describe, expect, it } from "vitest"

const migrationsDir = new URL("../../infra/migrations/", import.meta.url)

function readMigration(prefix: string): string {
  const files = readdirSync(migrationsDir).filter((name) =>
    name.startsWith(prefix),
  )

  if (files.length === 0) {
    throw new Error(`Missing migration ${prefix}`)
  }

  if (files.length > 1) {
    throw new Error(`Ambiguous migration ${prefix}: ${files.join(", ")}`)
  }

  return readFileSync(new URL(files[0], migrationsDir), "utf8")
}

// Index-prefixed files predate the timestamp rule and keep their names (ADR 0045)
const legacyPrefixes = ["0001", "0002", "0003"]

describe("migration filenames", () => {
  const files = readdirSync(migrationsDir).filter((name) =>
    name.endsWith(".sql"),
  )
  const prefixOf = (name: string) => name.split("_")[0]

  it("are snake_case with a numeric prefix", () => {
    expect(files.filter((name) => !/^\d+_[a-z0-9_]+\.sql$/.test(name))).toEqual(
      [],
    )
  })

  it("never share a prefix", () => {
    const prefixes = files.map(prefixOf)

    expect(prefixes.filter((p, i) => prefixes.indexOf(p) !== i)).toEqual([])
  })

  // A hand-typed stamp (`...120000`) can sort after a later real one, so wrangler applies them out of order.
  it("are stamped no later than now", () => {
    const now = new Date().toISOString().replace(/\D/g, "").slice(0, 14)

    expect(files.filter((name) => prefixOf(name) > now)).toEqual([])
  })

  it("use a 14-digit UTC timestamp unless legacy", () => {
    expect(
      files.filter(
        (name) =>
          !legacyPrefixes.includes(prefixOf(name)) &&
          !/^20\d{12}$/.test(prefixOf(name)),
      ),
    ).toEqual([])
  })
})

describe("migrations", () => {
  it("adds the new nullable columns on a fresh database", () => {
    const db = new DatabaseSync(":memory:")

    db.exec(readMigration("0001"))
    db.exec(readMigration("0002"))
    db.exec(
      `INSERT INTO measurements (id, date, weight_kg, waist_cm, sleep_hours, disposition, notes, created_at, updated_at)
       VALUES ('a', '2026-06-01', 72, 80.5, 7.5, 4, 'ok', 't', 't')`,
    )

    expect(db.prepare("SELECT * FROM measurements").get()).toMatchObject({
      waist_cm: 80.5,
      sleep_hours: 7.5,
      disposition: 4,
      notes: "ok",
    })
  })

  it("keeps existing rows and reads the new columns as null", () => {
    const db = new DatabaseSync(":memory:")

    db.exec(readMigration("0001"))
    db.exec(
      `INSERT INTO measurements (id, date, weight_kg, created_at, updated_at)
       VALUES ('old', '2026-05-01', 75, 't', 't')`,
    )
    db.exec(readMigration("0002"))

    expect(db.prepare("SELECT * FROM measurements").get()).toMatchObject({
      id: "old",
      weight_kg: 75,
      waist_cm: null,
      sleep_hours: null,
      disposition: null,
      notes: null,
    })
  })
})

describe("migration 0003", () => {
  function migratedDb() {
    const db = new DatabaseSync(":memory:")

    db.exec(readMigration("0001"))
    db.exec(readMigration("0002"))
    db.exec(
      `INSERT INTO measurements (id, date, weight_kg, created_at, updated_at)
       VALUES ('ownerless', '2026-05-01', 75, 't', 't')`,
    )
    db.exec(readMigration("0003"))
    db.exec(
      `INSERT INTO users (id, display_name, created_at, updated_at)
       VALUES ('a', 'A', 't', 't'), ('b', 'B', 't', 't')`,
    )

    return db
  }

  const insert = (userId: string, id: string) =>
    `INSERT INTO measurements (id, user_id, date, weight_kg, created_at, updated_at)
     VALUES ('${id}', '${userId}', '2026-06-01', 72, 't', 't')`

  it("drops the measurements that have no owner", () => {
    expect(migratedDb().prepare("SELECT * FROM measurements").all()).toEqual([])
  })

  it("lets two users record the same date but not one user twice", () => {
    const db = migratedDb()

    db.exec(insert("a", "a1"))
    db.exec(insert("b", "b1"))

    expect(() => db.exec(insert("a", "a2"))).toThrow(/UNIQUE/)
  })

  it("requires an existing owner and deletes a user's rows with the user", () => {
    const db = migratedDb()

    expect(() => db.exec(insert("missing", "x"))).toThrow(/FOREIGN KEY/)

    db.exec(insert("a", "a1"))
    db.exec(
      `INSERT INTO sessions (id_hash, user_id, expires_at, max_expires_at, created_at)
       VALUES ('h', 'a', 't', 't', 't')`,
    )
    db.exec("DELETE FROM users WHERE id = 'a'")

    expect(db.prepare("SELECT * FROM measurements").all()).toEqual([])
    expect(db.prepare("SELECT * FROM sessions").all()).toEqual([])
  })

  it("keeps one identity per provider user", () => {
    const db = migratedDb()
    const identity = `INSERT INTO user_identities (provider, provider_user_id, user_id, created_at)
      VALUES ('github', '1', 'a', 't')`

    db.exec(identity)

    expect(() => db.exec(identity)).toThrow(/UNIQUE|PRIMARY KEY/)
  })
})

describe("migration 20261122013813", () => {
  it("keeps existing users and reads their height and time zone as null", () => {
    const db = new DatabaseSync(":memory:")

    db.exec(readMigration("0001"))
    db.exec(readMigration("0002"))
    db.exec(readMigration("0003"))
    db.exec(
      `INSERT INTO users (id, display_name, created_at, updated_at)
       VALUES ('a', 'A', 't', 't')`,
    )
    db.exec(readMigration("20261122013813"))

    expect(db.prepare("SELECT * FROM users").get()).toMatchObject({
      id: "a",
      height_cm: null,
      time_zone: null,
    })
  })
})

describe("migration 20261213150257", () => {
  it("sets every existing account to pt-BR and requires a language afterwards", () => {
    const db = new DatabaseSync(":memory:")

    for (const prefix of ["0001", "0002", "0003"]) {
      db.exec(readMigration(prefix))
    }

    db.exec(
      `INSERT INTO users (id, display_name, created_at, updated_at)
       VALUES ('a', 'A', 't', 't')`,
    )
    db.exec(readMigration("20261213150257"))

    expect(db.prepare("SELECT id, language FROM users").all()).toEqual([
      { id: "a", language: "pt-BR" },
    ])
    expect(() =>
      db.exec("UPDATE users SET language = NULL WHERE id = 'a'"),
    ).toThrow(/NOT NULL/)
  })
})

describe("migration 20261213230728", () => {
  it("sets every existing account to metric units and requires them afterwards", () => {
    const db = new DatabaseSync(":memory:")

    for (const prefix of ["0001", "0002", "0003"]) {
      db.exec(readMigration(prefix))
    }

    db.exec(
      `INSERT INTO users (id, display_name, created_at, updated_at)
       VALUES ('a', 'A', 't', 't')`,
    )
    db.exec(readMigration("20261213150257"))
    db.exec(readMigration("20261213230728"))

    expect(
      db.prepare("SELECT id, weight_unit, length_unit FROM users").all(),
    ).toEqual([{ id: "a", weight_unit: "kg", length_unit: "cm" }])
    expect(() =>
      db.exec("UPDATE users SET weight_unit = NULL WHERE id = 'a'"),
    ).toThrow(/NOT NULL/)
    expect(() =>
      db.exec("UPDATE users SET length_unit = NULL WHERE id = 'a'"),
    ).toThrow(/NOT NULL/)
  })
})

describe("api_tokens migration", () => {
  function migratedDb() {
    const db = new DatabaseSync(":memory:")

    for (const prefix of [
      "0001",
      "0002",
      "0003",
      "20261122013813",
      "20261122034008",
    ]) {
      db.exec(readMigration(prefix))
    }

    db.exec(
      `INSERT INTO users (id, display_name, created_at, updated_at)
       VALUES ('a', 'A', 't', 't'), ('b', 'B', 't', 't')`,
    )

    return db
  }

  const insert = (id: string, userId: string, name: string, hash = id) =>
    `INSERT INTO api_tokens (id, user_id, name, token_hash, last_four, created_at)
     VALUES ('${id}', '${userId}', '${name}', '${hash}', 'abcd', 't')`

  it("keeps names unique per user and hashes unique overall", () => {
    const db = migratedDb()

    db.exec(insert("a1", "a", "Agente"))
    db.exec(insert("b1", "b", "Agente"))

    expect(() => db.exec(insert("a2", "a", "Agente"))).toThrow(/UNIQUE/)
    expect(() => db.exec(insert("a3", "a", "Outro", "a1"))).toThrow(/UNIQUE/)
  })

  it("deletes a user's tokens with the user", () => {
    const db = migratedDb()

    db.exec(insert("a1", "a", "Agente"))
    db.exec("DELETE FROM users WHERE id = 'a'")

    expect(db.prepare("SELECT * FROM api_tokens").all()).toEqual([])
  })
})

describe("goals migration", () => {
  function migratedDb() {
    const db = new DatabaseSync(":memory:")

    for (const name of readdirSync(migrationsDir)
      .filter((name) => name.endsWith(".sql"))
      .sort()) {
      db.exec(readFileSync(new URL(name, migrationsDir), "utf8"))
    }

    db.exec(
      `INSERT INTO users (id, display_name, created_at, updated_at)
       VALUES ('a', 'A', 't', 't'), ('b', 'B', 't', 't')`,
    )

    return db
  }

  const insert = (id: string, userId: string, endDate: string | null) =>
    `INSERT INTO goals (id, user_id, type, target_weight_kg, start_weight_kg, start_date, end_date, created_at, updated_at)
     VALUES ('${id}', '${userId}', 'lose', 70, 80, '2026-06-01', ${endDate === null ? "NULL" : `'${endDate}'`}, 't', 't')`

  it("allows one active goal per user next to any number of ended ones", () => {
    const db = migratedDb()

    db.exec(insert("a1", "a", "2026-06-10"))
    db.exec(insert("a2", "a", "2026-06-20"))
    db.exec(insert("a3", "a", null))
    db.exec(insert("b1", "b", null))

    expect(() => db.exec(insert("a4", "a", null))).toThrow(/UNIQUE/)
  })

  it("deletes a user's goals with the user", () => {
    const db = migratedDb()

    db.exec(insert("a1", "a", null))
    db.exec("DELETE FROM users WHERE id = 'a'")

    expect(db.prepare("SELECT * FROM goals").all()).toEqual([])
  })
})

describe("migration 20261204174523", () => {
  function migrated(prefixes: string[]) {
    const db = new DatabaseSync(":memory:")

    for (const prefix of prefixes) {
      db.exec(readMigration(prefix))
    }

    return db
  }

  const base = ["0001", "0002", "0003"]

  it("keeps existing measurements and reads the body-state columns as null", () => {
    const db = migrated(base)

    db.exec(
      `INSERT INTO users (id, display_name, created_at, updated_at)
       VALUES ('a', 'A', 't', 't')`,
    )
    db.exec(
      `INSERT INTO measurements (id, user_id, date, weight_kg, created_at, updated_at)
       VALUES ('old', 'a', '2026-05-01', 75, 't', 't')`,
    )
    db.exec(readMigration("20261204174523"))

    expect(db.prepare("SELECT * FROM measurements").get()).toMatchObject({
      id: "old",
      energy: null,
      alcohol: null,
      off_protocol: null,
      sick: null,
    })
  })

  describe("measurement_joint_pain", () => {
    const withMeasurement = () => {
      const db = migrated([...base, "20261204174523", "20261208010950"])

      db.exec(
        `INSERT INTO users (id, display_name, created_at, updated_at)
         VALUES ('a', 'A', 't', 't')`,
      )
      db.exec(
        `INSERT INTO measurements (id, user_id, date, weight_kg, created_at, updated_at)
         VALUES ('m', 'a', '2026-06-01', 72, 't', 't')`,
      )

      return db
    }

    it("stores one level per measurement and joint", () => {
      const db = withMeasurement()

      db.exec(
        `INSERT INTO measurement_joint_pain (measurement_id, joint, level)
         VALUES ('m', 'kneeRight', 1), ('m', 'neck', 5)`,
      )

      expect(
        db
          .prepare(
            "SELECT joint, level FROM measurement_joint_pain ORDER BY joint",
          )
          .all(),
      ).toEqual([
        { joint: "kneeRight", level: 1 },
        { joint: "neck", level: 5 },
      ])
      expect(() =>
        db.exec(
          "INSERT INTO measurement_joint_pain (measurement_id, joint, level) VALUES ('m', 'neck', 1)",
        ),
      ).toThrow()
    })

    it.each([0, 6])("rejects level %s", (level) => {
      const db = withMeasurement()

      expect(() =>
        db.exec(
          `INSERT INTO measurement_joint_pain (measurement_id, joint, level) VALUES ('m', 'neck', ${level})`,
        ),
      ).toThrow()
    })

    it("deletes the rows with their measurement", () => {
      const db = withMeasurement()

      db.exec(
        "INSERT INTO measurement_joint_pain (measurement_id, joint, level) VALUES ('m', 'neck', 3)",
      )
      db.exec("DELETE FROM measurements WHERE id = 'm'")

      expect(db.prepare("SELECT * FROM measurement_joint_pain").all()).toEqual(
        [],
      )
    })
  })

  it("stores the two scales and the two flags", () => {
    const db = migrated([...base, "20261204174523"])

    db.exec(
      `INSERT INTO users (id, display_name, created_at, updated_at)
       VALUES ('a', 'A', 't', 't')`,
    )
    db.exec(
      `INSERT INTO measurements (id, user_id, date, weight_kg, energy, alcohol, off_protocol, sick, created_at, updated_at)
       VALUES ('m', 'a', '2026-06-01', 72, 3, 2, 1, NULL, 't', 't')`,
    )

    expect(db.prepare("SELECT * FROM measurements").get()).toMatchObject({
      energy: 3,
      alcohol: 2,
      off_protocol: 1,
      sick: null,
    })
  })
})
