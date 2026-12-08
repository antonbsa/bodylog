import type { JointKey } from "../../../types/measurements"

export type AppBindings = {
  DB: D1Database
  /** Enables `POST /api/auth/dev-login`; set to "true" only in `.env.development`. */
  DEV_LOGIN_ENABLED?: string
  GITHUB_CLIENT_ID: string
  GITHUB_CLIENT_SECRET: string
  GOOGLE_CLIENT_ID: string
  GOOGLE_CLIENT_SECRET: string
  /** VAPID application server key (base64url, uncompressed P-256 point) browsers subscribe with. */
  VAPID_PUBLIC_KEY: string
  /** The matching private scalar `d` (base64url) the sender signs its VAPID JWT with. */
  VAPID_PRIVATE_KEY: string
}

export type CreateMeasurementInput = {
  date: string
  weightKg: number
  bodyFatPercentage?: number | null
  musclePercentage?: number | null
  restingMetabolismKcal?: number | null
  waistCm?: number | null
  sleepHours?: number | null
  disposition?: number | null
  energy?: number | null
  alcohol?: number | null
  offProtocol?: boolean | null
  sick?: boolean | null
  jointPain?: Partial<Record<JointKey, number | null>>
  notes?: string | null
}

export type UpdateMeasurementByDateInput = {
  weightKg: number
  bodyFatPercentage?: number | null
  musclePercentage?: number | null
  restingMetabolismKcal?: number | null
  waistCm?: number | null
  sleepHours?: number | null
  disposition?: number | null
  energy?: number | null
  alcohol?: number | null
  offProtocol?: boolean | null
  sick?: boolean | null
  jointPain?: Partial<Record<JointKey, number | null>>
  notes?: string | null
}

export type AppEnv = {
  Bindings: AppBindings
  Variables: {
    /** Set by `requireSession`, or by `requireApiToken` on the collector. */
    userId: string
  }
}

/** A valid import row; `fields` holds only the cells that carry a value, and `weightKg` is omitted only for a date that already has a record. */
export type ImportedMeasurementRow = {
  createdAt?: string
  date: string
  fields: Omit<UpdateMeasurementByDateInput, "weightKg">
  updatedAt: string
  weightKg?: number
}
