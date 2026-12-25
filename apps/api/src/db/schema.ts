import { sql } from "drizzle-orm"
import { LANGUAGES } from "../../../../domain/language"
import { LENGTH_UNITS, WEIGHT_UNITS } from "../../../../domain/units"
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
  unique,
} from "drizzle-orm/sqlite-core"

export const users = sqliteTable("users", {
  id: text().primaryKey(),
  displayName: text().notNull(),
  email: text(),
  createdAt: text().notNull(),
  updatedAt: text().notNull(),
  heightCm: real(),
  timeZone: text(),
  reminderTime: text(),
  measurementFields: text(),
  // The default backfills accounts that existed before the column; every insert sets it explicitly.
  language: text({ enum: LANGUAGES }).notNull().default("pt-BR"),
  weightUnit: text({ enum: WEIGHT_UNITS }).notNull().default("kg"),
  lengthUnit: text({ enum: LENGTH_UNITS }).notNull().default("cm"),
  // The target and stop time stay null until Water is first turned on; turning it off keeps them (ADR 0064).
  waterEnabled: integer({ mode: "boolean" }).notNull().default(false),
  waterTargetMl: integer(),
  waterStopTime: text(),
})

export const userIdentities = sqliteTable(
  "user_identities",
  {
    provider: text().notNull(),
    providerUserId: text().notNull(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    email: text(),
    createdAt: text().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.provider, table.providerUserId] }),
    index("idx_user_identities_user_id").on(table.userId),
  ],
)

export const sessions = sqliteTable(
  "sessions",
  {
    idHash: text().primaryKey(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: text().notNull(),
    maxExpiresAt: text().notNull(),
    createdAt: text().notNull(),
  },
  (table) => [
    index("idx_sessions_expires_at").on(table.expiresAt),
    index("idx_sessions_user_id").on(table.userId),
  ],
)

export const measurements = sqliteTable(
  "measurements",
  {
    id: text().primaryKey(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    date: text().notNull(),
    weightKg: real().notNull(),
    bodyFatPercentage: real(),
    musclePercentage: real(),
    restingMetabolismKcal: integer(),
    waistCm: real(),
    sleepHours: real(),
    disposition: integer(),
    notes: text(),
    createdAt: text().notNull(),
    updatedAt: text().notNull(),
    energy: integer(),
    alcohol: integer(),
    offProtocol: integer(),
    sick: integer(),
  },
  (table) => [unique().on(table.userId, table.date)],
)

export const apiTokens = sqliteTable(
  "api_tokens",
  {
    id: text().primaryKey(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text().notNull(),
    tokenHash: text().notNull().unique(),
    lastFour: text().notNull(),
    createdAt: text().notNull(),
    lastUsedAt: text(),
  },
  (table) => [unique().on(table.userId, table.name)],
)

export const pushSubscriptions = sqliteTable(
  "push_subscriptions",
  {
    id: text().primaryKey(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    endpoint: text().notNull().unique(),
    p256dh: text().notNull(),
    auth: text().notNull(),
    createdAt: text().notNull(),
    // One flag per notification type; a row with all of them off is deleted (ADR 0064, ADR 0072).
    dailyReminder: integer({ mode: "boolean" }).notNull().default(true),
    waterReminder: integer({ mode: "boolean" }).notNull().default(false),
    weeklySummary: integer({ mode: "boolean" }).notNull().default(false),
  },
  (table) => [index("push_subscriptions_user_id").on(table.userId)],
)

export const goals = sqliteTable(
  "goals",
  {
    id: text().primaryKey(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text().notNull(),
    targetWeightKg: real().notNull(),
    toleranceKg: real(),
    deadline: text(),
    weeklyRateKg: real(),
    targetBodyFatPercentage: real(),
    targetMusclePercentage: real(),
    targetWaistCm: real(),
    startWeightKg: real().notNull(),
    startBodyFatPercentage: real(),
    startMusclePercentage: real(),
    startWaistCm: real(),
    startDate: text().notNull(),
    endDate: text(),
    createdAt: text().notNull(),
    updatedAt: text().notNull(),
  },
  (table) => [
    // At most one active goal per user
    uniqueIndex("goals_one_active_per_user")
      .on(table.userId)
      .where(sql`${table.endDate} IS NULL`),
    index("goals_user_id_start_date_idx").on(table.userId, table.startDate),
  ],
)

// One row per recorded joint; a joint without a row is not recorded. No user_id: the owner is the measurement's user
export const measurementJointPain = sqliteTable(
  "measurement_joint_pain",
  {
    measurementId: text()
      .notNull()
      .references(() => measurements.id, { onDelete: "cascade" }),
    joint: text().notNull(),
    level: integer().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.measurementId, table.joint] }),
    check(
      "measurement_joint_pain_level_check",
      sql`${table.level} BETWEEN 1 AND 5`,
    ),
  ],
)

export const waterContainers = sqliteTable(
  "water_containers",
  {
    id: text().primaryKey(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text().notNull(),
    capacityMl: integer().notNull(),
    isDefault: integer({ mode: "boolean" }).notNull(),
    createdAt: text().notNull(),
    updatedAt: text().notNull(),
  },
  (table) => [
    unique().on(table.userId, table.name),
    // Exactly one default per user is kept by the repository; this index refuses a second one.
    uniqueIndex("water_containers_one_default_per_user")
      .on(table.userId)
      .where(sql`${table.isDefault} = 1`),
  ],
)

// The id is made by the client, so it is unique per user rather than globally: another user's id must never reach this row.
export const waterLogs = sqliteTable(
  "water_logs",
  {
    id: text().notNull(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amountMl: integer().notNull(),
    loggedAt: text().notNull(),
    // The local date in the account's time zone when the log was written; never recomputed.
    date: text().notNull(),
    createdAt: text().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index("water_logs_user_id_date_idx").on(table.userId, table.date),
  ],
)
