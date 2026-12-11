import * as z from "zod"

import { isDateOnly } from "../domain/date"
import { isJointPainLevel, recordedJointPain } from "../domain/joints"
import {
  MEASUREMENT_LIMITS,
  isWithinMeasurementLimit,
  normalizeNotes,
} from "../domain/measurement"

/** A joint that can carry a pain level (ADR 0058); the catalog order lives in `domain/joints.ts`. */
export const JointKey = z.enum([
  "neck",
  "shoulderLeft",
  "shoulderRight",
  "elbowLeft",
  "elbowRight",
  "wristLeft",
  "wristRight",
  "lowerBack",
  "hipLeft",
  "hipRight",
  "kneeLeft",
  "kneeRight",
  "ankleLeft",
  "ankleRight",
])
export type JointKey = z.infer<typeof JointKey>

/** Pain level 0–5 of the last 24 hours per joint; a joint without a level is not recorded. */
export const JointPain = z.partialRecord(JointKey, z.number())
export type JointPain = z.infer<typeof JointPain>

const jointLevel = z.number().refine(isJointPainLevel).nullish()

/**
 * The `jointPain` a request sends: a joint that is null or omitted is not recorded.
 * A strict object, not a record, which would drop an own `__proto__` key instead of rejecting it.
 */
export const JointPainInput = z.strictObject(
  Object.fromEntries(JointKey.options.map((joint) => [joint, jointLevel])) as {
    [joint in JointKey]: typeof jointLevel
  },
)
export type JointPainInput = z.infer<typeof JointPainInput>

export const Measurement = z.strictObject({
  id: z.string(),
  date: z.string(),
  weightKg: z.number(),
  bodyFatPercentage: z.number().nullable(),
  musclePercentage: z.number().nullable(),
  restingMetabolismKcal: z.number().nullable(),
  waistCm: z.number().nullable(),
  sleepHours: z.number().nullable(),
  disposition: z.number().nullable(),
  energy: z.number().nullable(),
  alcohol: z.number().nullable(),
  /** True or null, never false: an unchecked flag is unset (ADR 0053). */
  offProtocol: z.literal(true).nullable(),
  sick: z.literal(true).nullable(),
  /** Sparse: only the recorded joints, `{}` when none. */
  jointPain: JointPain,
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type Measurement = z.infer<typeof Measurement>

export const MeasurementDerivedValues = z.strictObject({
  /** Null while the user has no height set. */
  bmi: z.number().nullable(),
  bodyFatKg: z.number().nullable(),
  muscleKg: z.number().nullable(),
})
export type MeasurementDerivedValues = z.infer<typeof MeasurementDerivedValues>

/** A measurement with the values derived from the user's height. */
export const ListedMeasurement = Measurement.extend({
  derived: MeasurementDerivedValues,
})
export type ListedMeasurement = z.infer<typeof ListedMeasurement>

/** Response of `GET /api/measurements`. */
export const MeasurementListResponse = z.strictObject({
  items: z.array(ListedMeasurement),
})
export type MeasurementListResponse = z.infer<typeof MeasurementListResponse>

/** Response of `PUT /api/measurements/by-date/:date`. */
export const MeasurementSaveResponse = z.strictObject({ item: Measurement })
export type MeasurementSaveResponse = z.infer<typeof MeasurementSaveResponse>

/** Response of `GET /api/measurements/by-date/:date`; height lets the form recompute derived values, and is null while unset. */
export const MeasurementLookup = z.strictObject({
  heightCm: z.number().nullable(),
  item: Measurement,
})
export type MeasurementLookup = z.infer<typeof MeasurementLookup>

/** A real calendar date, `YYYY-MM-DD`. */
export const DateOnly = z.string().refine(isDateOnly)

const limited = (field: keyof typeof MEASUREMENT_LIMITS) =>
  z.number().refine((value) => isWithinMeasurementLimit(field, value))
const optionalLimited = (field: keyof typeof MEASUREMENT_LIMITS) =>
  limited(field)
    .nullish()
    .transform((value) => value ?? null)
/** A flag is true or unset: false and null both mean unset. */
const flag = z
  .boolean()
  .nullish()
  .transform((value) => (value === true ? true : null))

/**
 * Body of `PUT /api/measurements/by-date/:date`. The type is the wire input; parsing fills the omitted fields with null,
 * turns false flags into null, trims the notes and keeps only the recorded joints.
 */
export const MeasurementInput = z.object({
  weightKg: limited("weightKg"),
  bodyFatPercentage: optionalLimited("bodyFatPercentage"),
  musclePercentage: optionalLimited("musclePercentage"),
  restingMetabolismKcal: optionalLimited("restingMetabolismKcal"),
  waistCm: optionalLimited("waistCm"),
  sleepHours: optionalLimited("sleepHours"),
  disposition: optionalLimited("disposition"),
  energy: optionalLimited("energy"),
  alcohol: optionalLimited("alcohol"),
  offProtocol: flag,
  sick: flag,
  /** A joint that is null or omitted is not recorded; omitting the map is the same as `{}`. */
  jointPain: JointPainInput.nullish().transform((value) =>
    recordedJointPain(value ?? undefined),
  ),
  notes: z
    .string()
    .nullish()
    .transform((value) => (value == null ? null : normalizeNotes(value))),
})
export type MeasurementInput = z.input<typeof MeasurementInput>

const queryInteger = (min: number, max: number) =>
  z.string().regex(/^\d+$/).transform(Number).pipe(z.number().min(min).max(max))

/** Query of `GET /api/measurements`; a param left out stays out of the parsed query. */
export const MeasurementListQuery = z.object({
  from: DateOnly.optional(),
  limit: queryInteger(1, 100).optional(),
  offset: queryInteger(0, 10000).optional(),
  to: DateOnly.optional(),
})
export type MeasurementListQuery = z.input<typeof MeasurementListQuery>

/** One invalid cell of an import file; `row` counts records with the header as row 1 and `column` is the header as written in the file. */
export const CsvImportRowError = z.strictObject({
  column: z.string(),
  /** "Reason. Hint." The import preview titles a group with the reason and shows the hint below it. */
  message: z.string(),
  row: z.number(),
  value: z.string(),
})
export type CsvImportRowError = z.infer<typeof CsvImportRowError>

/** Response of `POST /api/import/csv/preview`: what the import would do, with nothing written. */
export const CsvImportPreview = z.strictObject({
  counts: z.strictObject({
    created: z.number(),
    /** Rows counted once, while `invalidRows` has one entry per invalid cell. */
    invalid: z.number(),
    noMeasurement: z.number(),
    updated: z.number(),
  }),
  ignoredColumns: z.array(z.string()),
  invalidRows: z.array(CsvImportRowError),
  /** First and last valid date; null when no row is valid. */
  period: z.strictObject({ from: z.string(), to: z.string() }).nullable(),
  updatedDates: z.array(z.string()),
})
export type CsvImportPreview = z.infer<typeof CsvImportPreview>

/** Response of `POST /api/import/csv`. */
export const CsvImportResult = z.strictObject({
  created: z.number(),
  skippedInvalid: z.number(),
  updated: z.number(),
})
export type CsvImportResult = z.infer<typeof CsvImportResult>

/** One item of `GET /api/collector/measurements`; `date` is the key, since there is one measurement per day per user. */
export const CollectorMeasurement = ListedMeasurement.omit({ id: true })
export type CollectorMeasurement = z.infer<typeof CollectorMeasurement>

/** Response of `GET /api/collector/measurements`, read by external clients with a personal API token. */
export const CollectorMeasurementsResponse = z.strictObject({
  count: z.number(),
  filters: z.strictObject({
    from: z.string().nullable(),
    to: z.string().nullable(),
  }),
  heightCm: z.number().nullable(),
  items: z.array(CollectorMeasurement),
})
export type CollectorMeasurementsResponse = z.infer<
  typeof CollectorMeasurementsResponse
>
