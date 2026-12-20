import * as z from "zod"

import { LANGUAGES } from "../domain/language"
import { isWithinHeightLimit } from "../domain/measurement"
import { OPTIONAL_MEASUREMENT_FIELDS } from "../domain/measurement-fields"
import { isReminderTime } from "../domain/reminder"
import { LENGTH_UNITS, WEIGHT_UNITS } from "../domain/units"
import { WATER_TARGET_MAX_ML, WATER_TARGET_MIN_ML } from "../domain/water"

/** The keys of the measurement fields an account can hide; weight is always shown. */
export const OptionalMeasurementField = z.enum(OPTIONAL_MEASUREMENT_FIELDS)
export type OptionalMeasurementField = z.infer<typeof OptionalMeasurementField>

/** The language the account's screens are shown in. */
export const Language = z.enum(LANGUAGES)
export type Language = z.infer<typeof Language>

/** The unit weight, fat mass and muscle mass are shown and entered in; storage stays kg (ADR 0057). */
export const WeightUnit = z.enum(WEIGHT_UNITS)
export type WeightUnit = z.infer<typeof WeightUnit>

/** The unit waist and height are shown and entered in; storage stays cm (ADR 0057). */
export const LengthUnit = z.enum(LENGTH_UNITS)
export type LengthUnit = z.infer<typeof LengthUnit>

export const SessionUser = z.strictObject({
  id: z.string(),
  displayName: z.string(),
  /** The provider's verified email, or null when it had none verified. */
  email: z.string().nullable(),
  /** Null until the user sets it in Settings; BMI is null meanwhile. */
  heightCm: z.number().nullable(),
  /** The IANA zone the device last reported; null until the first sync. */
  timeZone: z.string().nullable(),
  /** The local `HH:MM` of the daily reminder; null until the user picks one. */
  reminderTime: z.string().nullable(),
  /** The optional fields the account shows, in canonical order; screens hide the rest (ADR 0052). */
  measurementFields: z.array(OptionalMeasurementField),
  /** The language the account's screens are shown in. */
  language: Language,
  /** The unit weight, fat mass and muscle mass are shown in. */
  weightUnit: WeightUnit,
  /** The unit waist and height are shown in. */
  lengthUnit: LengthUnit,
  /** Whether the Water card, containers and reminder are on; turning it off keeps the data (ADR 0064). */
  waterEnabled: z.boolean(),
  /** The daily Water target in ml; null until Water is first turned on. */
  waterTargetMl: z.number().nullable(),
  /** The local `HH:MM` the Drinking window ends; null until Water is first turned on. */
  waterStopTime: z.string().nullable(),
})
export type SessionUser = z.infer<typeof SessionUser>

/** Response of `GET /api/auth/session`, `POST /api/auth/dev-login` and `PATCH /api/me`. */
export const SessionResponse = z.strictObject({
  user: SessionUser,
})
export type SessionResponse = z.infer<typeof SessionResponse>

/**
 * An IANA zone name Intl accepts, refusing UTC offsets like "+03:00" even where Intl takes them.
 * Kept as sent: the app compares it with the device's own spelling, which the Worker's ICU may canonicalize differently.
 */
function isTimeZone(value: string): boolean {
  if (!/^[A-Za-z][\w+\-/]*$/.test(value)) {
    return false
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format()

    return true
  } catch {
    return false
  }
}

/** Body of `PATCH /api/me`: at least one field; a null height or reminder time clears it, and `measurementFields` replaces the whole list. Turning Water on for the first time fills the target, the stop time and the first container; with Water on, the stop time must be after the reminder time (07:00 when unset). */
export const UpdateProfileRequest = z
  .object({
    heightCm: z.number().refine(isWithinHeightLimit).nullable().optional(),
    timeZone: z.string().refine(isTimeZone).optional(),
    reminderTime: z.string().refine(isReminderTime).nullable().optional(),
    measurementFields: z.array(OptionalMeasurementField).optional(),
    language: Language.optional(),
    weightUnit: WeightUnit.optional(),
    lengthUnit: LengthUnit.optional(),
    waterEnabled: z.boolean().optional(),
    waterTargetMl: z
      .number()
      .int()
      .min(WATER_TARGET_MIN_ML)
      .max(WATER_TARGET_MAX_ML)
      .optional(),
    waterStopTime: z.string().refine(isReminderTime).optional(),
  })
  // A field sent as null is present, so this counts keys rather than values.
  .refine((update) => Object.keys(update).length > 0)
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequest>
