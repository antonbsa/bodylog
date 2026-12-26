import { describe, expect, it } from "vitest"

import { UserRepository } from "../../apps/api/src/db/repositories/users"
import { WaterContainerRepository } from "../../apps/api/src/db/repositories/water-containers"
import {
  DEFAULT_MEASUREMENT_FIELDS,
  OPTIONAL_MEASUREMENT_FIELDS,
} from "../../domain/measurement-fields"
import { parseSeedOptions } from "../../infra/scripts/local-db/dates"
import { buildDefaultSeedMeasurements } from "../../infra/scripts/local-db/seed-data"
import { buildSeedSql } from "../../infra/scripts/local-db/seed-sql"
import { createSqliteD1 } from "../api/sqlite-d1"

const seedSql = buildSeedSql(
  buildDefaultSeedMeasurements(new Date("2026-06-11T12:00:00Z")),
  new Date("2026-06-11T12:00:00Z"),
)

function countByOwner(sqlite: ReturnType<typeof createSqliteD1>["sqlite"]) {
  return sqlite
    .prepare(
      "SELECT user_id, COUNT(*) AS count FROM measurements GROUP BY user_id",
    )
    .all()
}

describe("local seed SQL", () => {
  it("creates the dev user once and attaches every seeded row to it", () => {
    const { sqlite } = createSqliteD1()

    sqlite.exec(seedSql)
    sqlite.exec(seedSql)

    expect(
      sqlite
        .prepare(
          "SELECT provider, provider_user_id, user_id FROM user_identities",
        )
        .all(),
    ).toEqual([
      { provider: "dev", provider_user_id: "dev", user_id: "dev-seed:user" },
    ])
    expect(countByOwner(sqlite)).toEqual([
      { count: expect.any(Number), user_id: "dev-seed:user" },
    ])
  })

  it("gives the dev user it creates a height, so seeded BMI shows", () => {
    const { sqlite } = createSqliteD1()

    sqlite.exec(seedSql)

    expect(sqlite.prepare("SELECT height_cm FROM users").all()).toEqual([
      { height_cm: 180 },
    ])
  })

  it("attaches the rows to a dev user that dev-login already created", () => {
    const { sqlite } = createSqliteD1()

    sqlite.exec(`
      INSERT INTO users (id, display_name, created_at, updated_at) VALUES ('from-dev-login', 'Dev', 't', 't');
      INSERT INTO user_identities (provider, provider_user_id, user_id, created_at) VALUES ('dev', 'dev', 'from-dev-login', 't');
    `)
    sqlite.exec(seedSql)

    expect(sqlite.prepare("SELECT id FROM users").all()).toEqual([
      { id: "from-dev-login" },
    ])
    expect(countByOwner(sqlite)).toEqual([
      { count: expect.any(Number), user_id: "from-dev-login" },
    ])
  })

  it("leaves another user's measurement on a seeded date alone", () => {
    const { sqlite } = createSqliteD1()

    sqlite.exec(`
      INSERT INTO users (id, display_name, created_at, updated_at) VALUES ('ana', 'Ana', 't', 't');
      INSERT INTO measurements (id, user_id, date, weight_kg, created_at, updated_at) VALUES ('ana-1', 'ana', '2026-06-11', 55, 't', 't');
    `)
    sqlite.exec(seedSql)

    expect(
      sqlite
        .prepare("SELECT weight_kg FROM measurements WHERE id = 'ana-1'")
        .get(),
    ).toEqual({ weight_kg: 55 })
  })

  it("fills waist, sleep and disposition, leaving them empty on the missing-values record", () => {
    const { sqlite } = createSqliteD1()
    const select =
      "SELECT waist_cm, sleep_hours, disposition FROM measurements WHERE date = ?"

    sqlite.exec(seedSql)

    const regular = sqlite.prepare(select).get("2026-06-10") as {
      waist_cm: number | null
      sleep_hours: number | null
      disposition: number | null
    }
    expect(regular.waist_cm).not.toBeNull()
    expect(regular.sleep_hours).not.toBeNull()
    expect(Number.isInteger(regular.disposition)).toBe(true)
    expect(regular.disposition).toBeGreaterThanOrEqual(1)
    expect(regular.disposition).toBeLessThanOrEqual(5)
    expect(sqlite.prepare(select).get("2026-06-09")).toEqual({
      waist_cm: null,
      sleep_hours: null,
      disposition: null,
    })
  })

  it("fills the new columns on seed rows that already exist without them", () => {
    const { sqlite } = createSqliteD1()

    sqlite.exec(seedSql)
    sqlite.exec(
      "UPDATE measurements SET waist_cm = NULL, sleep_hours = NULL, disposition = NULL",
    )
    sqlite.exec(seedSql)

    expect(
      sqlite
        .prepare(
          "SELECT COUNT(*) AS count FROM measurements WHERE waist_cm IS NULL",
        )
        .get(),
    ).toEqual({ count: 1 })
  })
})

describe("dev user settings", () => {
  const getUser = (d1: D1Database, id = "dev-seed:user") =>
    new UserRepository(d1).getById(id)

  it("turns on every measurement field and Water with a default container", async () => {
    const { d1, sqlite } = createSqliteD1()

    sqlite.exec(seedSql)
    sqlite.exec(seedSql)

    expect(await getUser(d1)).toMatchObject({
      measurementFields: OPTIONAL_MEASUREMENT_FIELDS,
      waterEnabled: true,
      waterTargetMl: 2500,
      waterStopTime: "21:00",
    })
    expect(
      await new WaterContainerRepository(d1, "dev-seed:user").list(),
    ).toEqual([
      {
        id: "dev-seed:container",
        name: "Garrafa",
        capacityMl: 500,
        isDefault: true,
      },
    ])
  })

  it("turns them on for a dev user that dev-login already created, and for nobody else", async () => {
    const { d1, sqlite } = createSqliteD1()

    sqlite.exec(`
      INSERT INTO users (id, display_name, created_at, updated_at) VALUES ('from-dev-login', 'Dev', 't', 't'), ('ana', 'Ana', 't', 't');
      INSERT INTO user_identities (provider, provider_user_id, user_id, created_at) VALUES ('dev', 'dev', 'from-dev-login', 't');
    `)
    sqlite.exec(seedSql)

    expect(await getUser(d1, "from-dev-login")).toMatchObject({
      measurementFields: OPTIONAL_MEASUREMENT_FIELDS,
      waterEnabled: true,
    })
    expect(await getUser(d1, "ana")).toMatchObject({
      measurementFields: DEFAULT_MEASUREMENT_FIELDS,
      waterEnabled: false,
    })
  })

  it("keeps the choices made in Settings when seeding again", async () => {
    const { d1, sqlite } = createSqliteD1()

    sqlite.exec(seedSql)
    await new UserRepository(d1).updateProfile("dev-seed:user", {
      measurementFields: ["waistCm"],
      waterEnabled: false,
    })
    sqlite.exec(seedSql)

    expect(await getUser(d1)).toMatchObject({
      measurementFields: ["waistCm"],
      waterEnabled: false,
    })
  })
})

describe("seed history length", () => {
  const today = new Date("2026-06-11T12:00:00Z")

  it("covers at least 90 days by default and seeds N weeks with previousWeeks", () => {
    const count = (weeks?: number) =>
      buildDefaultSeedMeasurements(today, weeks).length

    expect(count()).toBe(13 * 7 + 4)
    expect(count(9)).toBe(9 * 7 + 4)
  })

  it("seeds one row per day with no duplicate dates", () => {
    const dates = buildDefaultSeedMeasurements(today, 9).map(
      (measurement) => measurement.date,
    )

    expect(new Set(dates).size).toBe(dates.length)
    expect(dates[0]).toBe("2026-04-06")
    expect(dates.at(-1)).toBe("2026-06-11")
  })

  it("parses --today and --weeks and rejects anything else", () => {
    expect(
      parseSeedOptions(["--today", "2026-06-11", "--weeks", "9"]).previousWeeks,
    ).toBe(9)
    expect(parseSeedOptions([]).previousWeeks).toBe(13)
    expect(() => parseSeedOptions(["--weeks", "0"])).toThrow()
    expect(() => parseSeedOptions(["--months", "2"])).toThrow()
  })
})
