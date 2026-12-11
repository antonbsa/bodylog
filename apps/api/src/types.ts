import type {
  JointPainInput,
  Measurement,
  MeasurementInput,
} from "../../../contracts/measurements"

import type { RequestRepositories } from "./http/request-repositories"
import type { User } from "./db/repositories/users"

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

/**
 * A measurement write: only the weight is required, since the repository defaults the other fields to null.
 * The joint map is the parsed one, where a null map has already become `{}`, so it is typed without null.
 */
export type UpdateMeasurementByDateInput = Partial<
  Omit<MeasurementInput, "jointPain">
> & {
  jointPain?: JointPainInput
} & Pick<MeasurementInput, "weightKg">

export type CreateMeasurementInput = UpdateMeasurementByDateInput &
  Pick<Measurement, "date">

export type AppEnv = {
  Bindings: AppBindings
  Variables: {
    /** Set by `requireSession` or `requireApiToken`, together with `user` and `repositories`. */
    userId: string
    /** The authenticated user, loaded once per request. */
    user: User
    /** Set with `userId`, so a handler never builds a repository. */
    repositories: RequestRepositories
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
