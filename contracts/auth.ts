import * as z from "zod"

/** The keys of the measurement fields an account can hide; weight is always shown. */
export const OptionalMeasurementField = z.enum([
  "bodyFatPercentage",
  "musclePercentage",
  "restingMetabolismKcal",
  "waistCm",
  "sleepHours",
  "disposition",
  "energy",
  "alcohol",
  "jointPain",
  "offProtocol",
  "sick",
  "notes",
])
export type OptionalMeasurementField = z.infer<typeof OptionalMeasurementField>

export const SessionUser = z.strictObject({
  id: z.string(),
  displayName: z.string(),
  /** The provider's verified email, or null when it had none verified. */
  email: z.string().nullable(),
  /** Null until the user sets it in Ajustes; BMI is null meanwhile. */
  heightCm: z.number().nullable(),
  /** The IANA zone the device last reported; null until the first sync. */
  timeZone: z.string().nullable(),
  /** The local `HH:MM` of the daily reminder; null until the user picks one. */
  reminderTime: z.string().nullable(),
  /** The optional fields the account shows, in canonical order; screens hide the rest (ADR 0052). */
  measurementFields: z.array(OptionalMeasurementField),
})
export type SessionUser = z.infer<typeof SessionUser>

/** Response of `GET /api/auth/session`, `POST /api/auth/dev-login` and `PATCH /api/me`. */
export const SessionResponse = z.strictObject({
  user: SessionUser,
})
export type SessionResponse = z.infer<typeof SessionResponse>

/** Body of `PATCH /api/me`: at least one field; a null height or reminder time clears it, and `measurementFields` replaces the whole list. */
export const UpdateProfileRequest = z.strictObject({
  heightCm: z.number().nullable().optional(),
  timeZone: z.string().optional(),
  reminderTime: z.string().nullable().optional(),
  measurementFields: z.array(OptionalMeasurementField).optional(),
})
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequest>
