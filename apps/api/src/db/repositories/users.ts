import { and, eq, getTableColumns, notInArray, sql } from "drizzle-orm"

import {
  DEFAULT_MEASUREMENT_FIELDS,
  isOptionalMeasurementField,
  normalizeMeasurementFields,
} from "../../../../../domain/measurement-fields"
import type { OptionalMeasurementField } from "../../../../../contracts/auth"
import { createDb, type Db } from "../client"
import { userIdentities, users } from "../schema"

export type User = {
  id: string
  displayName: string
  email: string | null
  heightCm: number | null
  timeZone: string | null
  reminderTime: string | null
  measurementFields: OptionalMeasurementField[]
}

/** The fields `PATCH /api/me` may change; an absent key keeps the stored value. */
export type ProfileUpdate = {
  heightCm?: number | null
  timeZone?: string
  reminderTime?: string | null
  measurementFields?: OptionalMeasurementField[]
}

/** What a provider says about the person signing in; `email` is set only when the provider verified it. */
export type ProviderProfile = {
  provider: string
  providerUserId: string
  displayName: string
  email: string | null
}

/* eslint-disable @typescript-eslint/no-unused-vars -- the timestamps stay out of the user selection */
const {
  createdAt: _created,
  updatedAt: _updated,
  ...selectedColumns
} = getTableColumns(users)
/* eslint-enable @typescript-eslint/no-unused-vars */

/** The user columns every read returns, shared with the session join. */
export const userColumns = selectedColumns

export type UserRow = Omit<typeof users.$inferSelect, "createdAt" | "updatedAt">

type UserRepositoryOptions = {
  createId?: () => string
  now?: () => Date
}

export class UserRepository {
  private readonly createId: () => string
  private readonly db: Db
  private readonly now: () => Date

  constructor(d1: D1Database, options: UserRepositoryOptions = {}) {
    this.db = createDb(d1)
    this.createId = options.createId ?? (() => crypto.randomUUID())
    this.now = options.now ?? (() => new Date())
  }

  async getById(id: string): Promise<User | null> {
    const [row] = await this.db
      .select(userColumns)
      .from(users)
      .where(eq(users.id, id))

    return row ? mapUserRow(row) : null
  }

  async updateProfile(id: string, update: ProfileUpdate): Promise<User | null> {
    // Drizzle skips undefined values, so an absent key keeps the stored value.
    const [row] = await this.db
      .update(users)
      .set({
        updatedAt: this.now().toISOString(),
        heightCm: update.heightCm,
        timeZone: update.timeZone,
        reminderTime: update.reminderTime,
        measurementFields:
          update.measurementFields &&
          JSON.stringify(normalizeMeasurementFields(update.measurementFields)),
      })
      .where(eq(users.id, id))
      .returning(userColumns)

    return row ? mapUserRow(row) : null
  }

  /** Returns the identity's user with its display name and email refreshed; a new identity joins the user owning its verified email, or creates one. */
  async upsertFromProfile(profile: ProviderProfile): Promise<User> {
    const timestamp = this.now().toISOString()
    const [existing] = await this.db
      .select({ userId: userIdentities.userId })
      .from(userIdentities)
      .where(
        and(
          eq(userIdentities.provider, profile.provider),
          eq(userIdentities.providerUserId, profile.providerUserId),
        ),
      )

    if (existing) {
      // A linked user keeps its email when this identity has no verified one; another identity may still verify it.
      await this.db.batch([
        this.db
          .update(users)
          .set({
            displayName: profile.displayName,
            email: sql`COALESCE(${profile.email}, ${users.email})`,
            updatedAt: timestamp,
          })
          .where(eq(users.id, existing.userId)),
        this.db
          .update(userIdentities)
          .set({ email: profile.email })
          .where(
            and(
              eq(userIdentities.provider, profile.provider),
              eq(userIdentities.providerUserId, profile.providerUserId),
            ),
          ),
      ])

      const user = await this.getById(existing.userId)

      if (!user) {
        throw new Error(`User ${existing.userId} vanished during sign-in`)
      }

      return user
    }

    const insertIdentity = (userId: string) =>
      this.db.insert(userIdentities).values({
        provider: profile.provider,
        providerUserId: profile.providerUserId,
        userId,
        email: profile.email,
        createdAt: timestamp,
      })
    // Identity emails are stored only when verified, so a match here is always verified on both sides (ADR 0044).
    const [linked] = profile.email
      ? await this.db
          .select({ userId: userIdentities.userId })
          .from(userIdentities)
          .where(
            and(
              sql`${userIdentities.email} = ${profile.email} COLLATE NOCASE`,
              notInArray(
                userIdentities.userId,
                this.db
                  .select({ userId: userIdentities.userId })
                  .from(userIdentities)
                  .where(eq(userIdentities.provider, profile.provider)),
              ),
            ),
          )
          .orderBy(userIdentities.createdAt)
          .limit(1)
      : []

    if (linked) {
      await this.db.batch([
        this.db
          .update(users)
          .set({
            displayName: profile.displayName,
            email: profile.email,
            updatedAt: timestamp,
          })
          .where(eq(users.id, linked.userId)),
        insertIdentity(linked.userId),
      ])

      const user = await this.getById(linked.userId)

      if (!user) {
        throw new Error(`User ${linked.userId} vanished during sign-in`)
      }

      return user
    }

    const id = this.createId()

    await this.db.batch([
      this.db.insert(users).values({
        id,
        displayName: profile.displayName,
        email: profile.email,
        createdAt: timestamp,
        updatedAt: timestamp,
      }),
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
    }
  }
}

export function mapUserRow(row: UserRow): User {
  return {
    ...row,
    measurementFields: parseMeasurementFields(row.measurementFields),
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
