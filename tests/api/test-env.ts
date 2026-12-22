import { createHash } from "node:crypto"

import { SESSION_COOKIE_NAME } from "../../apps/api/src/features/auth/session"
import { createSqliteD1 } from "./sqlite-d1"

const DAY_MS = 24 * 60 * 60 * 1000

export type MeasurementSeed = {
  id?: string
  date: string
  weight_kg: number
  body_fat_percentage?: number | null
  muscle_percentage?: number | null
  resting_metabolism_kcal?: number | null
  waist_cm?: number | null
  sleep_hours?: number | null
  disposition?: number | null
  energy?: number | null
  alcohol?: number | null
  off_protocol?: number | null
  sick?: number | null
  notes?: string | null
  created_at?: string
  updated_at?: string
}

/** An app env over the SQLite-backed D1, with helpers that write users, sessions and measurements straight to the tables. */
export function createTestEnv(overrides: Record<string, string> = {}) {
  const { d1, sqlite } = createSqliteD1()
  const env = {
    DB: d1,
    GITHUB_CLIENT_ID: "test-client-id",
    GITHUB_CLIENT_SECRET: "test-client-secret",
    GOOGLE_CLIENT_ID: "test-google-client-id",
    GOOGLE_CLIENT_SECRET: "test-google-client-secret",
    VAPID_PUBLIC_KEY: "test-vapid-public-key",
    VAPID_PRIVATE_KEY: "test-vapid-private-key",
    ...overrides,
  }

  function createUser(
    id: string,
    displayName = id,
    options: {
      heightCm?: number | null
      measurementFields?: string[] | null
      reminderTime?: string | null
    } = {},
  ) {
    sqlite
      .prepare(
        "INSERT INTO users (id, display_name, email, height_cm, reminder_time, measurement_fields, created_at, updated_at) VALUES (?, ?, NULL, ?, ?, ?, 't', 't')",
      )
      .run(
        id,
        displayName,
        options.heightCm ?? null,
        options.reminderTime ?? null,
        options.measurementFields
          ? JSON.stringify(options.measurementFields)
          : null,
      )

    return id
  }

  /** Inserts a session row for the user and returns the `cookie` header that carries it. */
  function createSession(
    userId: string,
    options: { expiresAt?: Date; maxExpiresAt?: Date; sessionId?: string } = {},
  ) {
    const now = Date.now()
    const sessionId = options.sessionId ?? `session-${crypto.randomUUID()}`

    sqlite
      .prepare(
        "INSERT INTO sessions (id_hash, user_id, expires_at, max_expires_at, created_at) VALUES (?, ?, ?, ?, ?)",
      )
      .run(
        createHash("sha256").update(sessionId).digest("hex"),
        userId,
        (options.expiresAt ?? new Date(now + 30 * DAY_MS)).toISOString(),
        (options.maxExpiresAt ?? new Date(now + 180 * DAY_MS)).toISOString(),
        new Date(now).toISOString(),
      )

    return `${SESSION_COOKIE_NAME}=${sessionId}`
  }

  /** A user with a live session, for tests that only need "someone signed in". */
  function signIn(
    userId = "user-a",
    options: Parameters<typeof createUser>[2] = {},
  ) {
    createUser(userId, userId, options)

    return createSession(userId)
  }

  function insertMeasurement(userId: string, row: MeasurementSeed) {
    sqlite
      .prepare(
        `INSERT INTO measurements (id, user_id, date, weight_kg, body_fat_percentage, muscle_percentage, resting_metabolism_kcal, waist_cm, sleep_hours, disposition, energy, alcohol, off_protocol, sick, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        row.id ?? `${userId}-${row.date}`,
        userId,
        row.date,
        row.weight_kg,
        row.body_fat_percentage ?? null,
        row.muscle_percentage ?? null,
        row.resting_metabolism_kcal ?? null,
        row.waist_cm ?? null,
        row.sleep_hours ?? null,
        row.disposition ?? null,
        row.energy ?? null,
        row.alcohol ?? null,
        row.off_protocol ?? null,
        row.sick ?? null,
        row.notes ?? null,
        row.created_at ?? "2026-06-10T12:00:00.000Z",
        row.updated_at ?? row.created_at ?? "2026-06-10T12:00:00.000Z",
      )
  }

  function insertJointPain(
    measurementId: string,
    joint: string,
    level: number,
  ) {
    sqlite
      .prepare(
        "INSERT INTO measurement_joint_pain (measurement_id, joint, level) VALUES (?, ?, ?)",
      )
      .run(measurementId, joint, level)
  }

  function insertWaterLog(userId: string, date: string, amountMl: number) {
    sqlite
      .prepare(
        "INSERT INTO water_logs (id, user_id, amount_ml, logged_at, date, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .run(
        crypto.randomUUID(),
        userId,
        amountMl,
        `${date}T12:00:00.000Z`,
        date,
        `${date}T12:00:00.000Z`,
      )
  }

  /** Every joint row of the user's measurements, by measurement id then joint. */
  function jointPainRows(userId: string) {
    return sqlite
      .prepare(
        `SELECT jp.measurement_id, jp.joint, jp.level FROM measurement_joint_pain jp
         JOIN measurements m ON m.id = jp.measurement_id
         WHERE m.user_id = ? ORDER BY jp.measurement_id, jp.joint`,
      )
      .all(userId) as Array<{
      joint: string
      level: number
      measurement_id: string
    }>
  }

  function measurementRows(userId: string) {
    return sqlite
      .prepare("SELECT * FROM measurements WHERE user_id = ? ORDER BY date")
      .all(userId) as Array<Record<string, unknown>>
  }

  return {
    createSession,
    createUser,
    env,
    insertJointPain,
    insertMeasurement,
    insertWaterLog,
    jointPainRows,
    measurementRows,
    signIn,
    sqlite,
  }
}

/** The origin `app.request` resolves relative paths against; the app's own writes carry it, as a browser sends it. */
export const TEST_ORIGIN = "http://localhost"

export const SIGNED_IN_USER_ID = "user-a"
/** The cookie header every `createSignedInEnv` env accepts, since each one stores the same fixed session id. */
export const SIGNED_IN_COOKIE = `${SESSION_COOKIE_NAME}=test-session`

export const SIGNED_IN_HEIGHT_CM = 168

/** A test env with one signed-in user, 168 cm tall, owning `rows`; requests authenticate with `SIGNED_IN_COOKIE`. */
export function createSignedInEnv(rows: MeasurementSeed[] = []) {
  const testEnv = createTestEnv()

  testEnv.createUser(SIGNED_IN_USER_ID, SIGNED_IN_USER_ID, {
    heightCm: SIGNED_IN_HEIGHT_CM,
  })
  testEnv.createSession(SIGNED_IN_USER_ID, { sessionId: "test-session" })

  for (const row of rows) {
    testEnv.insertMeasurement(SIGNED_IN_USER_ID, row)
  }

  return testEnv
}
