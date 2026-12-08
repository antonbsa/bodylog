import {
  isJointKey,
  normalizeTrackedJoints,
} from "../../../../../domain/joints"
import {
  DEFAULT_MEASUREMENT_FIELDS,
  isOptionalMeasurementField,
  normalizeMeasurementFields,
} from "../../../../../domain/measurement-fields"
import type { OptionalMeasurementField } from "../../../../../types/auth"
import type { JointKey } from "../../../../../types/measurements"

export type User = {
  id: string
  displayName: string
  email: string | null
  heightCm: number | null
  timeZone: string | null
  reminderTime: string | null
  measurementFields: OptionalMeasurementField[]
  trackedJoints: JointKey[]
}

/** The fields `PATCH /api/me` may change; an absent key keeps the stored value. */
export type ProfileUpdate = {
  heightCm?: number | null
  timeZone?: string
  reminderTime?: string | null
  measurementFields?: OptionalMeasurementField[]
  trackedJoints?: JointKey[]
}

/** What a provider says about the person signing in; `email` is set only when the provider verified it. */
export type ProviderProfile = {
  provider: string
  providerUserId: string
  displayName: string
  email: string | null
}

type UserRow = {
  id: string
  display_name: string
  email: string | null
  height_cm: number | null
  time_zone: string | null
  reminder_time: string | null
  measurement_fields: string | null
  tracked_joints: string | null
}

const USER_COLUMNS =
  "id, display_name, email, height_cm, time_zone, reminder_time, measurement_fields, tracked_joints"

type UserRepositoryOptions = {
  createId?: () => string
  now?: () => Date
}

export class UserRepository {
  private readonly createId: () => string
  private readonly now: () => Date

  constructor(
    private readonly db: D1Database,
    options: UserRepositoryOptions = {},
  ) {
    this.createId = options.createId ?? (() => crypto.randomUUID())
    this.now = options.now ?? (() => new Date())
  }

  async getById(id: string): Promise<User | null> {
    const row = await this.db
      .prepare(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`)
      .bind(id)
      .first<UserRow>()

    return row ? mapUserRow(row) : null
  }

  async updateProfile(id: string, update: ProfileUpdate): Promise<User | null> {
    const assignments = ["updated_at = ?"]
    const values: Array<number | string | null> = [this.now().toISOString()]

    if (update.heightCm !== undefined) {
      assignments.push("height_cm = ?")
      values.push(update.heightCm)
    }

    if (update.timeZone !== undefined) {
      assignments.push("time_zone = ?")
      values.push(update.timeZone)
    }

    if (update.reminderTime !== undefined) {
      assignments.push("reminder_time = ?")
      values.push(update.reminderTime)
    }

    if (update.measurementFields !== undefined) {
      assignments.push("measurement_fields = ?")
      values.push(
        JSON.stringify(normalizeMeasurementFields(update.measurementFields)),
      )
    }

    if (update.trackedJoints !== undefined) {
      assignments.push("tracked_joints = ?")
      values.push(JSON.stringify(normalizeTrackedJoints(update.trackedJoints)))
    }

    const row = await this.db
      .prepare(
        `UPDATE users SET ${assignments.join(", ")} WHERE id = ? RETURNING ${USER_COLUMNS}`,
      )
      .bind(...values, id)
      .first<UserRow>()

    return row ? mapUserRow(row) : null
  }

  /** Returns the identity's user with its display name and email refreshed; a new identity joins the user owning its verified email, or creates one. */
  async upsertFromProfile(profile: ProviderProfile): Promise<User> {
    const timestamp = this.now().toISOString()
    const existing = await this.db
      .prepare(
        "SELECT user_id FROM user_identities WHERE provider = ? AND provider_user_id = ?",
      )
      .bind(profile.provider, profile.providerUserId)
      .first<{ user_id: string }>()

    if (existing) {
      // A linked user keeps its email when this identity has no verified one; another identity may still verify it.
      await this.db.batch([
        this.db
          .prepare(
            "UPDATE users SET display_name = ?, email = COALESCE(?, email), updated_at = ? WHERE id = ?",
          )
          .bind(
            profile.displayName,
            profile.email,
            timestamp,
            existing.user_id,
          ),
        this.db
          .prepare(
            "UPDATE user_identities SET email = ? WHERE provider = ? AND provider_user_id = ?",
          )
          .bind(profile.email, profile.provider, profile.providerUserId),
      ])

      const user = await this.getById(existing.user_id)

      if (!user) {
        throw new Error(`User ${existing.user_id} vanished during sign-in`)
      }

      return user
    }

    const insertIdentity = (userId: string) =>
      this.db
        .prepare(
          "INSERT INTO user_identities (provider, provider_user_id, user_id, email, created_at) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(
          profile.provider,
          profile.providerUserId,
          userId,
          profile.email,
          timestamp,
        )
    // Identity emails are stored only when verified, so a match here is always verified on both sides (ADR 0044).
    const linked = profile.email
      ? await this.db
          .prepare(
            "SELECT user_id FROM user_identities WHERE email = ? COLLATE NOCASE AND user_id NOT IN (SELECT user_id FROM user_identities WHERE provider = ?) ORDER BY created_at LIMIT 1",
          )
          .bind(profile.email, profile.provider)
          .first<{ user_id: string }>()
      : null

    if (linked) {
      await this.db.batch([
        this.db
          .prepare(
            "UPDATE users SET display_name = ?, email = ?, updated_at = ? WHERE id = ?",
          )
          .bind(profile.displayName, profile.email, timestamp, linked.user_id),
        insertIdentity(linked.user_id),
      ])

      const user = await this.getById(linked.user_id)

      if (!user) {
        throw new Error(`User ${linked.user_id} vanished during sign-in`)
      }

      return user
    }

    const id = this.createId()

    await this.db.batch([
      this.db
        .prepare(
          "INSERT INTO users (id, display_name, email, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(id, profile.displayName, profile.email, timestamp, timestamp),
      insertIdentity(id),
    ])

    return {
      id,
      displayName: profile.displayName,
      email: profile.email,
      heightCm: null,
      timeZone: null,
      reminderTime: null,
      measurementFields: [...DEFAULT_MEASUREMENT_FIELDS],
      trackedJoints: [],
    }
  }
}

function mapUserRow(row: UserRow): User {
  return {
    id: row.id,
    displayName: row.display_name,
    email: row.email,
    heightCm: row.height_cm,
    timeZone: row.time_zone,
    reminderTime: row.reminder_time,
    measurementFields: parseMeasurementFields(row.measurement_fields),
    trackedJoints: parseTrackedJoints(row.tracked_joints),
  }
}

/** A NULL column is the default set; unknown keys are dropped so a stale value can't reach the clients. */
function parseMeasurementFields(
  stored: string | null,
): OptionalMeasurementField[] {
  if (stored === null) {
    return [...DEFAULT_MEASUREMENT_FIELDS]
  }

  const parsed: unknown = JSON.parse(stored)

  return normalizeMeasurementFields(
    Array.isArray(parsed) ? parsed.filter(isOptionalMeasurementField) : [],
  )
}

/** A NULL column is no joint tracked; unknown keys are dropped like in `parseMeasurementFields`. */
function parseTrackedJoints(stored: string | null): JointKey[] {
  if (stored === null) {
    return []
  }

  const parsed: unknown = JSON.parse(stored)

  return normalizeTrackedJoints(
    Array.isArray(parsed) ? parsed.filter(isJointKey) : [],
  )
}
