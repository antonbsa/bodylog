import { MEASUREMENT_LIMITS } from "@domain/measurement"
import { lengthLimit, weightLimit, type DisplayLimit } from "@domain/units"
import type { Language } from "@contracts/auth"
import type { MessageKey } from "@domain/messages"
import { withAccountUnits, METRIC_CATALOG } from "@/lib/metric-catalog"
import { getDecimalSeparator } from "@/lib/number-format"
import {
  formatMaskedDigits,
  maskedDigitsToNumber,
  numberToMaskedDigits,
} from "@/lib/numeric-mask"
import { fromDisplayValue, toDisplayValue, type Units } from "@/lib/units"

/** What `NumberField` takes to render and mask one field. */
export type NumericFieldInput = {
  decimals: number
  label: MessageKey
  maxDigits: number
  unit: string
}

type CatalogFieldKey =
  | "bodyFatPercentage"
  | "musclePercentage"
  | "restingMetabolismKcal"
  | "sleepHours"
  | "waistCm"
  | "weightKg"

/** The fields Entry and Goal collect: the six catalog metrics, and Goal's weight-change tolerance and weekly rate. */
export type FieldKey = CatalogFieldKey | "toleranceKg" | "weeklyRateKg"

export type NumericFieldFailure = { code: "range" } & DisplayLimit & {
    unit: string
  }

/** A stored value: kg, cm or the plain number; null or undefined when unset. */
type Stored = number | null | undefined

type FieldSpec = {
  decimals: (units: Units) => number
  /** The key whose dimension (weight, length) converts the value; null when it has none. */
  convertAs: "waistCm" | "weightKg" | null
  label?: MessageKey
  maxDigits: number
}

const fixed = (decimals: number) => () => decimals

const SPECS: Record<FieldKey, FieldSpec> = {
  bodyFatPercentage: { convertAs: null, decimals: fixed(1), maxDigits: 3 },
  musclePercentage: { convertAs: null, decimals: fixed(1), maxDigits: 3 },
  restingMetabolismKcal: { convertAs: null, decimals: fixed(0), maxDigits: 4 },
  sleepHours: { convertAs: null, decimals: fixed(1), maxDigits: 3 },
  toleranceKg: {
    convertAs: "weightKg",
    decimals: fixed(1),
    label: "goal.tolerance.label",
    maxDigits: 3,
  },
  waistCm: { convertAs: "waistCm", decimals: fixed(1), maxDigits: 4 },
  // lb takes 1 decimal: a 0.1 lb step is wider than the 0.01 kg storage step, so a typed pace reads back unchanged.
  weeklyRateKg: {
    convertAs: "weightKg",
    decimals: (units) => (units.weight === "kg" ? 2 : 1),
    label: "goal.rate.label",
    maxDigits: 3,
  },
  weightKg: { convertAs: "weightKg", decimals: fixed(1), maxDigits: 4 },
}

/** The hard limit of a field in the account's units, so the message and the check agree with what the API accepts; none for a field the domain checks. */
function limitIn(key: FieldKey, units: Units): Partial<DisplayLimit> {
  switch (key) {
    case "weightKg":
      return weightLimit(key, units.weight)
    case "waistCm":
      return lengthLimit(key, units.length)
    case "toleranceKg":
      return {}
    case "weeklyRateKg":
      // The smallest typed step, which meets the domain's 0.01 kg minimum pace
      return { min: 10 ** -SPECS[key].decimals(units) }
    default:
      return MEASUREMENT_LIMITS[key]
  }
}

/**
 * Converts, checks and formats one numeric field in the account's units, so a stored kg or cm reads back as typed and a value left as shown is saved untouched.
 */
export function numericField(key: FieldKey, units: Units) {
  const spec = SPECS[key]
  const decimals = spec.decimals(units)
  const convertAs = spec.convertAs ?? key
  const catalogKey = key as CatalogFieldKey
  const isCatalog = spec.label === undefined
  const unit = isCatalog
    ? withAccountUnits(key, METRIC_CATALOG[catalogKey], units).unit
    : units.weight
  const limit = limitIn(key, units)

  const input: NumericFieldInput = {
    decimals,
    label: spec.label ?? (`metric.${catalogKey}` as const),
    maxDigits: spec.maxDigits,
    unit,
  }

  /** The digits that show a stored value in the account's units; "" for none. */
  function digits(stored: Stored): string {
    return numberToMaskedDigits(shown(stored), decimals)
  }

  /** A stored value in the account's units; null for none. */
  function shown(stored: Stored): number | null {
    return stored == null ? null : toDisplayValue(convertAs, stored, units)
  }

  return {
    /** The kg, cm or plain value the digits stand for. Digits equal to what `original` shows return `original` itself, so saving another field doesn't drift it by the rounding of the shown unit. */
    stored(digitsTyped: string, original: Stored): number | null {
      const typed = maskedDigitsToNumber(digitsTyped, decimals)

      if (typed === null) {
        return null
      }

      return original != null && shown(original) === typed
        ? original
        : fromDisplayValue(convertAs, typed, units)
    },

    /** Why the digits are invalid, with the limit in the account's units; an empty field is valid. */
    check(digitsTyped: string): NumericFieldFailure | null {
      const typed = maskedDigitsToNumber(digitsTyped, decimals)
      const { max = Infinity, min = -Infinity } = limit

      return typed === null || (typed >= min && typed <= max)
        ? null
        : { code: "range", max, min, unit }
    },

    /** A stored value as the text shown for it, with the language's decimal separator; "" for none. */
    format(stored: Stored, language: Language): string {
      return formatMaskedDigits(
        digits(stored),
        decimals,
        getDecimalSeparator(language),
      )
    },

    digits,
    input,
    /** The limits the domain states in kg or cm, in the account's units. */
    limit,
    shown,
  }
}

export type NumericField = ReturnType<typeof numericField>
