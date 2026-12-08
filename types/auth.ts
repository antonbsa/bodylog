import type { JointKey } from "./measurements"

/** The keys of the measurement fields an account can hide; weight is always shown. */
export type OptionalMeasurementField =
  | "bodyFatPercentage"
  | "musclePercentage"
  | "restingMetabolismKcal"
  | "waistCm"
  | "sleepHours"
  | "disposition"
  | "energy"
  | "alcohol"
  | "offProtocol"
  | "sick"
  | "notes"

export type SessionUser = {
  id: string
  displayName: string
  /** The provider's verified email, or null when it had none verified. */
  email: string | null
  /** Null until the user sets it in Ajustes; BMI is null meanwhile. */
  heightCm: number | null
  /** The IANA zone the device last reported; null until the first sync. */
  timeZone: string | null
  /** The local `HH:MM` of the daily reminder; null until the user picks one. */
  reminderTime: string | null
  /** The optional fields the account shows, in canonical order; screens hide the rest (ADR 0052). */
  measurementFields: OptionalMeasurementField[]
  /** The joints whose pain Registro asks for, in catalog order; none until the account opts in (ADR 0058). */
  trackedJoints: JointKey[]
}

/** Response of `GET /api/auth/session`, `POST /api/auth/dev-login` and `PATCH /api/me`. */
export type SessionResponse = {
  user: SessionUser
}

/** Body of `PATCH /api/me`: at least one field; a null height or reminder time clears it, and `measurementFields` and `trackedJoints` replace the whole list. */
export type UpdateProfileRequest = {
  heightCm?: number | null
  timeZone?: string
  reminderTime?: string | null
  measurementFields?: OptionalMeasurementField[]
  trackedJoints?: JointKey[]
}
