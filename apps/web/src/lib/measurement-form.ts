import { JOINT_KEYS, recordedJointPain } from "@domain/joints"
import {
  MEASUREMENT_LIMITS,
  calculateDerivedValues,
  normalizeNotes,
} from "@domain/measurement"
import type { Translate } from "@domain/messages"
import { numericField, type NumericFieldFailure } from "@/lib/numeric-field"
import { METRIC_UNITS, type Units } from "@/lib/units"
import type {
  JointKey,
  JointPainInput,
  Measurement,
  MeasurementDerivedValues,
  MeasurementInput,
} from "@contracts/measurements"

export type NumericFieldKey =
  | "bodyFatPercentage"
  | "musclePercentage"
  | "restingMetabolismKcal"
  | "sleepHours"
  | "waistCm"
  | "weightKg"

export const NUMERIC_FIELD_ORDER: readonly NumericFieldKey[] = [
  "weightKg",
  "bodyFatPercentage",
  "musclePercentage",
  "restingMetabolismKcal",
  "waistCm",
  "sleepHours",
]

/**
 * The next shown field to focus once `key` is full on its first edit; null otherwise and after the last shown field.
 * Unchanged digits never advance: the input reports a digit rejected at the cap as a change.
 */
export function nextFieldToFocus(
  key: NumericFieldKey,
  previousDigits: string,
  digits: string,
  isFirstEdit: boolean,
  isShown: (field: NumericFieldKey) => boolean = () => true,
): NumericFieldKey | null {
  if (
    !isFirstEdit ||
    digits === previousDigits ||
    digits.length < numericField(key, METRIC_UNITS).input.maxDigits
  ) {
    return null
  }

  return (
    NUMERIC_FIELD_ORDER.slice(NUMERIC_FIELD_ORDER.indexOf(key) + 1).find(
      isShown,
    ) ?? null
  )
}

export type FormValues = {
  digits: Record<NumericFieldKey, string>
  disposition: number | null
  energy: number | null
  alcohol: number | null
  offProtocol: true | null
  sick: true | null
  /** The joints picked in Entry; null is picked without a level yet, which saves nothing. */
  jointPain: JointPainInput
  notes: string
}

const SLEEP_STEP_HOURS = 0.5
const SLEEP_DEFAULT_HOURS = 7

export const EMPTY_FORM: FormValues = {
  digits: {
    bodyFatPercentage: "",
    musclePercentage: "",
    restingMetabolismKcal: "",
    sleepHours: "",
    waistCm: "",
    weightKg: "",
  },
  disposition: null,
  energy: null,
  alcohol: null,
  offProtocol: null,
  sick: null,
  jointPain: {},
  notes: "",
}

/** The form of a stored measurement, with weight and waist in the account's units. */
export function formFromMeasurement(
  measurement: Measurement | null,
  units: Units = METRIC_UNITS,
): FormValues {
  if (!measurement) {
    return EMPTY_FORM
  }

  const digits = { ...EMPTY_FORM.digits }

  for (const key of NUMERIC_FIELD_ORDER) {
    const stored = measurement[key]

    digits[key] = numericField(key, units).digits(stored)
  }

  return {
    digits,
    disposition: measurement.disposition,
    energy: measurement.energy,
    alcohol: measurement.alcohol,
    offProtocol: measurement.offProtocol,
    sick: measurement.sick,
    jointPain: { ...measurement.jointPain },
    notes: measurement.notes ?? "",
  }
}

export function isSameForm(a: FormValues, b: FormValues): boolean {
  return (
    a.disposition === b.disposition &&
    a.energy === b.energy &&
    a.alcohol === b.alcohol &&
    a.offProtocol === b.offProtocol &&
    a.sick === b.sick &&
    JOINT_KEYS.every(
      (joint) => (a.jointPain[joint] ?? null) === (b.jointPain[joint] ?? null),
    ) &&
    a.notes === b.notes &&
    NUMERIC_FIELD_ORDER.every((key) => a.digits[key] === b.digits[key])
  )
}

/** The pain map with the joint set to the level; null keeps the joint picked without a level. */
export function withJointPain(
  jointPain: JointPainInput,
  joint: JointKey,
  level: number | null,
): JointPainInput {
  return { ...jointPain, [joint]: level }
}

/** The pain map with the joint picked (without a level) or unpicked, dropping its level. */
export function withJointPicked(
  jointPain: JointPainInput,
  joint: JointKey,
  picked: boolean,
): JointPainInput {
  const next = { ...jointPain }

  if (picked) {
    next[joint] = next[joint] ?? null
  } else {
    delete next[joint]
  }

  return next
}

/** The picked joints, in catalog order. */
export function pickedJoints(jointPain: JointPainInput): JointKey[] {
  return JOINT_KEYS.filter((joint) => joint in jointPain)
}

/** Why a field is invalid; the screen turns it into text with `formErrorMessage`. */
export type FormError = { code: "weightRequired" } | NumericFieldFailure

export type FormErrors = Partial<Record<NumericFieldKey, FormError>>

/** The error of a field, or null when it is valid. */
export function validateField(
  key: NumericFieldKey,
  values: FormValues,
  units: Units = METRIC_UNITS,
): FormError | null {
  const digits = values.digits[key]

  if (digits === "" && key === "weightKg") {
    return { code: "weightRequired" }
  }

  return numericField(key, units).check(digits)
}

export function validateForm(
  values: FormValues,
  units: Units = METRIC_UNITS,
): FormErrors {
  const errors: FormErrors = {}

  for (const key of NUMERIC_FIELD_ORDER) {
    const error = validateField(key, values, units)

    if (error) {
      errors[key] = error
    }
  }

  return errors
}

export function formErrorMessage(error: FormError, t: Translate): string {
  return error.code === "weightRequired"
    ? t("entry.error.weightRequired")
    : t("entry.error.range", {
        max: error.max,
        min: error.min,
        unit: error.unit,
      })
}

/** Builds the PUT body in kg and cm: an emptied field is sent as null so the stored value is cleared. `original` is the measurement being edited, if any. */
export function buildMeasurementInput(
  values: FormValues,
  units: Units = METRIC_UNITS,
  original: Measurement | null = null,
): MeasurementInput | null {
  // A value left as shown keeps its stored value, so saving a note doesn't drift it by the rounding of the shown unit
  const stored = (key: NumericFieldKey) =>
    numericField(key, units).stored(values.digits[key], original?.[key])
  const weightKg = stored("weightKg")

  if (weightKg === null) {
    return null
  }

  return {
    bodyFatPercentage: stored("bodyFatPercentage"),
    disposition: values.disposition,
    energy: values.energy,
    alcohol: values.alcohol,
    offProtocol: values.offProtocol,
    sick: values.sick,
    jointPain: recordedJointPain(values.jointPain),
    musclePercentage: stored("musclePercentage"),
    notes: normalizeNotes(values.notes),
    restingMetabolismKcal: stored("restingMetabolismKcal"),
    sleepHours: stored("sleepHours"),
    waistCm: stored("waistCm"),
    weightKg,
  }
}

/** Derived values in kg from the current form; null while the weight is missing or invalid, and BMI null while the height is unset. */
export function deriveFromForm(
  values: FormValues,
  heightCm: number | null,
  units: Units = METRIC_UNITS,
): MeasurementDerivedValues | null {
  const valid = (key: NumericFieldKey) =>
    numericField(key, units).check(values.digits[key]) === null
  const weightKg = valid("weightKg")
    ? numericField("weightKg", units).stored(values.digits.weightKg, null)
    : null

  if (weightKg === null) {
    return null
  }

  return calculateDerivedValues(
    {
      bodyFatPercentage: validPercentage(values, "bodyFatPercentage", units),
      musclePercentage: validPercentage(values, "musclePercentage", units),
      weightKg,
    },
    heightCm,
  )
}

function validPercentage(
  values: FormValues,
  key: "bodyFatPercentage" | "musclePercentage",
  units: Units,
): number | null {
  const field = numericField(key, units)

  return field.check(values.digits[key]) === null
    ? field.stored(values.digits[key], null)
    : null
}

/**
 * Next sleep digits for a stepper tap. An empty field first takes the
 * previous recorded value (7 h when there is none); later taps step 0.5 h
 * within 0-24 h.
 */
export function stepSleepDigits(
  currentDigits: string,
  direction: 1 | -1,
  previousHours: number | null,
): string {
  const sleep = numericField("sleepHours", METRIC_UNITS)
  const { max, min } = MEASUREMENT_LIMITS.sleepHours
  const current = sleep.stored(currentDigits, null)
  const next =
    current === null
      ? (previousHours ?? SLEEP_DEFAULT_HOURS)
      : Math.min(max, Math.max(min, current + direction * SLEEP_STEP_HOURS))

  return sleep.digits(next)
}
