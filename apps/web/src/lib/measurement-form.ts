import { JOINT_KEYS, recordedJointPain } from "@domain/joints"
import {
  MEASUREMENT_LIMITS,
  calculateDerivedValues,
  normalizeNotes,
} from "@domain/measurement"
import type { MessageKey, Translate } from "@/lib/language"
import { maskedDigitsToNumber, numberToMaskedDigits } from "@/lib/numeric-mask"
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

export type NumericFieldConfig = {
  decimals: number
  label: MessageKey
  maxDigits: number
  unit: string
}

export const NUMERIC_FIELD_ORDER: readonly NumericFieldKey[] = [
  "weightKg",
  "bodyFatPercentage",
  "musclePercentage",
  "restingMetabolismKcal",
  "waistCm",
  "sleepHours",
]

export const NUMERIC_FIELDS: Record<NumericFieldKey, NumericFieldConfig> = {
  bodyFatPercentage: {
    decimals: 1,
    label: "settings.fields.field.bodyFatPercentage",
    maxDigits: 3,
    unit: "%",
  },
  musclePercentage: {
    decimals: 1,
    label: "settings.fields.field.musclePercentage",
    maxDigits: 3,
    unit: "%",
  },
  restingMetabolismKcal: {
    decimals: 0,
    label: "settings.fields.field.restingMetabolismKcal",
    maxDigits: 4,
    unit: "kcal",
  },
  sleepHours: {
    decimals: 1,
    label: "settings.fields.field.sleepHours",
    maxDigits: 3,
    unit: "h",
  },
  waistCm: {
    decimals: 1,
    label: "settings.fields.field.waistCm",
    maxDigits: 4,
    unit: "cm",
  },
  weightKg: {
    decimals: 1,
    label: "settings.fields.field.weightKg",
    maxDigits: 4,
    unit: "kg",
  },
}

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
    digits.length < NUMERIC_FIELDS[key].maxDigits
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

export type FormErrors = Partial<Record<NumericFieldKey, string>>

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

export function formFromMeasurement(
  measurement: Measurement | null,
): FormValues {
  if (!measurement) {
    return EMPTY_FORM
  }

  const digits = { ...EMPTY_FORM.digits }

  for (const key of NUMERIC_FIELD_ORDER) {
    digits[key] = numberToMaskedDigits(
      measurement[key],
      NUMERIC_FIELDS[key].decimals,
    )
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

export function getFieldNumber(
  values: FormValues,
  key: NumericFieldKey,
): number | null {
  return maskedDigitsToNumber(values.digits[key], NUMERIC_FIELDS[key].decimals)
}

/** Why a field is invalid; an empty optional field is valid. */
function fieldFailure(
  key: NumericFieldKey,
  values: FormValues,
): "required" | "range" | null {
  const value = getFieldNumber(values, key)

  if (value === null) {
    return key === "weightKg" ? "required" : null
  }

  const { max, min } = MEASUREMENT_LIMITS[key]

  return value < min || value > max ? "range" : null
}

/** Returns the error message for a field, or an empty string when it is valid. */
export function validateField(
  key: NumericFieldKey,
  values: FormValues,
  t: Translate,
): string {
  const failure = fieldFailure(key, values)

  if (failure === "required") {
    return t("entry.error.weightRequired")
  }

  if (failure === "range") {
    const { max, min } = MEASUREMENT_LIMITS[key]

    return t("entry.error.range", { max, min, unit: NUMERIC_FIELDS[key].unit })
  }

  return ""
}

export function validateForm(values: FormValues, t: Translate): FormErrors {
  const errors: FormErrors = {}

  for (const key of NUMERIC_FIELD_ORDER) {
    const message = validateField(key, values, t)

    if (message) {
      errors[key] = message
    }
  }

  return errors
}

/** Builds the PUT body: an emptied field is sent as null so the stored value is cleared. */
export function buildMeasurementInput(
  values: FormValues,
): MeasurementInput | null {
  const weightKg = getFieldNumber(values, "weightKg")

  if (weightKg === null) {
    return null
  }

  return {
    bodyFatPercentage: getFieldNumber(values, "bodyFatPercentage"),
    disposition: values.disposition,
    energy: values.energy,
    alcohol: values.alcohol,
    offProtocol: values.offProtocol,
    sick: values.sick,
    jointPain: recordedJointPain(values.jointPain),
    musclePercentage: getFieldNumber(values, "musclePercentage"),
    notes: normalizeNotes(values.notes),
    restingMetabolismKcal: getFieldNumber(values, "restingMetabolismKcal"),
    sleepHours: getFieldNumber(values, "sleepHours"),
    waistCm: getFieldNumber(values, "waistCm"),
    weightKg,
  }
}

/** Derived values from the current form; null while the weight is missing or invalid, and BMI null while the height is unset. */
export function deriveFromForm(
  values: FormValues,
  heightCm: number | null,
): MeasurementDerivedValues | null {
  if (fieldFailure("weightKg", values) !== null) {
    return null
  }

  const weightKg = getFieldNumber(values, "weightKg")

  if (weightKg === null) {
    return null
  }

  return calculateDerivedValues(
    {
      bodyFatPercentage: validPercentage(values, "bodyFatPercentage"),
      musclePercentage: validPercentage(values, "musclePercentage"),
      weightKg,
    },
    heightCm,
  )
}

function validPercentage(
  values: FormValues,
  key: "bodyFatPercentage" | "musclePercentage",
): number | null {
  return fieldFailure(key, values) === null ? getFieldNumber(values, key) : null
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
  const { decimals } = NUMERIC_FIELDS.sleepHours
  const { max, min } = MEASUREMENT_LIMITS.sleepHours
  const current = maskedDigitsToNumber(currentDigits, decimals)
  const next =
    current === null
      ? (previousHours ?? SLEEP_DEFAULT_HOURS)
      : Math.min(max, Math.max(min, current + direction * SLEEP_STEP_HOURS))

  return numberToMaskedDigits(next, decimals)
}
