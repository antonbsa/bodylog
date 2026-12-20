import { JOINT_KEYS, recordedJointPain } from "@domain/joints"
import {
  MEASUREMENT_LIMITS,
  calculateDerivedValues,
  normalizeNotes,
} from "@domain/measurement"
import type { MessageKey, Translate } from "@/lib/language"
import { lengthLimit, weightLimit } from "@domain/units"
import { maskedDigitsToNumber, numberToMaskedDigits } from "@/lib/numeric-mask"
import {
  METRIC_UNITS,
  fromDisplayValue,
  toDisplayValue,
  unitOfMetric,
  type Units,
} from "@/lib/units"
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

/** The field's config with the account's unit for weight and waist. */
export function numericFieldConfig(
  key: NumericFieldKey,
  units: Units,
): NumericFieldConfig {
  const config = NUMERIC_FIELDS[key]

  return { ...config, unit: unitOfMetric(key, units) ?? config.unit }
}

/** The hard limit of a field in the account's units, so the message and the check agree with what the API accepts. */
function limitIn(key: NumericFieldKey, units: Units) {
  return key === "weightKg"
    ? weightLimit(key, units.weight)
    : key === "waistCm"
      ? lengthLimit(key, units.length)
      : MEASUREMENT_LIMITS[key]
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

    digits[key] = numberToMaskedDigits(
      stored === null ? null : toDisplayValue(key, stored, units),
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
  units: Units = METRIC_UNITS,
): "required" | "range" | null {
  const value = getFieldNumber(values, key)

  if (value === null) {
    return key === "weightKg" ? "required" : null
  }

  const { max, min } = limitIn(key, units)

  return value < min || value > max ? "range" : null
}

/** Returns the error message for a field, or an empty string when it is valid. */
export function validateField(
  key: NumericFieldKey,
  values: FormValues,
  t: Translate,
  units: Units = METRIC_UNITS,
): string {
  const failure = fieldFailure(key, values, units)

  if (failure === "required") {
    return t("entry.error.weightRequired")
  }

  if (failure === "range") {
    const { max, min } = limitIn(key, units)

    return t("entry.error.range", {
      max,
      min,
      unit: numericFieldConfig(key, units).unit,
    })
  }

  return ""
}

export function validateForm(
  values: FormValues,
  t: Translate,
  units: Units = METRIC_UNITS,
): FormErrors {
  const errors: FormErrors = {}

  for (const key of NUMERIC_FIELD_ORDER) {
    const message = validateField(key, values, t, units)

    if (message) {
      errors[key] = message
    }
  }

  return errors
}

/**
 * The kg or cm to store for a weight or waist field typed in the account's units.
 * A value the user left as shown keeps the stored one, so saving a note doesn't drift it by the rounding of the shown unit.
 */
function storedValue(
  values: FormValues,
  key: "waistCm" | "weightKg",
  units: Units,
  original: Measurement | null,
): number | null {
  const typed = getFieldNumber(values, key)
  const stored = original?.[key] ?? null

  if (typed === null) {
    return null
  }

  return stored !== null && toDisplayValue(key, stored, units) === typed
    ? stored
    : fromDisplayValue(key, typed, units)
}

/** Builds the PUT body in kg and cm: an emptied field is sent as null so the stored value is cleared. `original` is the measurement being edited, if any. */
export function buildMeasurementInput(
  values: FormValues,
  units: Units = METRIC_UNITS,
  original: Measurement | null = null,
): MeasurementInput | null {
  const weightKg = storedValue(values, "weightKg", units, original)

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
    waistCm: storedValue(values, "waistCm", units, original),
    weightKg,
  }
}

/** Derived values in kg from the current form; null while the weight is missing or invalid, and BMI null while the height is unset. */
export function deriveFromForm(
  values: FormValues,
  heightCm: number | null,
  units: Units = METRIC_UNITS,
): MeasurementDerivedValues | null {
  if (fieldFailure("weightKg", values, units) !== null) {
    return null
  }

  const typedWeight = getFieldNumber(values, "weightKg")

  if (typedWeight === null) {
    return null
  }

  const weightKg = fromDisplayValue("weightKg", typedWeight, units)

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
  return fieldFailure(key, values, units) === null
    ? getFieldNumber(values, key)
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
  const { decimals } = NUMERIC_FIELDS.sleepHours
  const { max, min } = MEASUREMENT_LIMITS.sleepHours
  const current = maskedDigitsToNumber(currentDigits, decimals)
  const next =
    current === null
      ? (previousHours ?? SLEEP_DEFAULT_HOURS)
      : Math.min(max, Math.max(min, current + direction * SLEEP_STEP_HOURS))

  return numberToMaskedDigits(next, decimals)
}
