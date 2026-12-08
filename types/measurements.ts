/** A joint that can carry a pain level (ADR 0058); the catalog order lives in `domain/joints.ts`. */
export type JointKey =
  | "neck"
  | "shoulderLeft"
  | "shoulderRight"
  | "elbowLeft"
  | "elbowRight"
  | "wristLeft"
  | "wristRight"
  | "lowerBack"
  | "hipLeft"
  | "hipRight"
  | "kneeLeft"
  | "kneeRight"
  | "ankleLeft"
  | "ankleRight"

/** Pain level 0–5 of the last 24 hours per joint; a joint without a level is not recorded. */
export type JointPain = Partial<Record<JointKey, number>>

/** The `jointPain` a request sends: a joint that is null or omitted is not recorded. */
export type JointPainInput = Partial<Record<JointKey, number | null>>

export type Measurement = {
  id: string
  date: string
  weightKg: number
  bodyFatPercentage: number | null
  musclePercentage: number | null
  restingMetabolismKcal: number | null
  waistCm: number | null
  sleepHours: number | null
  disposition: number | null
  energy: number | null
  alcohol: number | null
  /** True or null, never false: an unchecked flag is unset (ADR 0053). */
  offProtocol: true | null
  sick: true | null
  /** Sparse: only the recorded joints, `{}` when none. */
  jointPain: JointPain
  notes: string | null
  createdAt: string
  updatedAt: string
}

/** Response of `GET /api/measurements/by-date/:date`; height lets the form recompute derived values, and is null while unset. */
export type MeasurementLookup = {
  heightCm: number | null
  item: Measurement
}

export type MeasurementInput = {
  bodyFatPercentage: number | null
  musclePercentage: number | null
  restingMetabolismKcal: number | null
  waistCm: number | null
  sleepHours: number | null
  disposition: number | null
  energy: number | null
  alcohol: number | null
  /** The API also accepts false and stores it as null. */
  offProtocol: boolean | null
  sick: boolean | null
  /** A joint that is null or omitted is not recorded; omitting the map is the same as `{}`. */
  jointPain?: JointPainInput
  notes: string | null
  weightKg: number
}

export type MeasurementDerivedValues = {
  /** Null while the user has no height set. */
  bmi: number | null
  bodyFatKg: number | null
  muscleKg: number | null
}

/** One invalid cell of an import file; `row` counts records with the header as row 1 and `column` is the header as written in the file. */
export type CsvImportRowError = {
  column: string
  /** "Reason. Hint." The import preview titles a group with the reason and shows the hint below it. */
  message: string
  row: number
  value: string
}

/** Response of `POST /api/import/csv/preview`: what the import would do, with nothing written. */
export type CsvImportPreview = {
  counts: {
    created: number
    /** Rows counted once, while `invalidRows` has one entry per invalid cell. */
    invalid: number
    noMeasurement: number
    updated: number
  }
  ignoredColumns: string[]
  invalidRows: CsvImportRowError[]
  /** First and last valid date; null when no row is valid. */
  period: { from: string; to: string } | null
  updatedDates: string[]
}

/** Response of `POST /api/import/csv`. */
export type CsvImportResult = {
  created: number
  skippedInvalid: number
  updated: number
}

/** One item of `GET /api/collector/measurements`; `date` is the key, since there is one measurement per day per user. */
export type CollectorMeasurement = Omit<Measurement, "id"> & {
  derived: MeasurementDerivedValues
}

/** Response of `GET /api/collector/measurements`, read by external clients with a personal API token. */
export type CollectorMeasurementsResponse = {
  count: number
  filters: { from: string | null; to: string | null }
  heightCm: number | null
  items: CollectorMeasurement[]
}
