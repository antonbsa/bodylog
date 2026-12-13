import { MEASUREMENT_LIMITS, HEIGHT_CM_LIMIT } from "./measurement"
import { roundToTwoDecimals } from "./numeric"

/** The weight units an account can pick; storage is always kg (ADR 0057). */
export const WEIGHT_UNITS = ["kg", "lb"] as const
export type WeightUnit = (typeof WEIGHT_UNITS)[number]

/** The length units an account can pick; storage is always cm (ADR 0057). */
export const LENGTH_UNITS = ["cm", "in"] as const
export type LengthUnit = (typeof LENGTH_UNITS)[number]

const KG_PER_LB = 0.45359237
const CM_PER_IN = 2.54
const IN_PER_FT = 12

function roundToOneDecimal(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10
}

/** The kg stored for a weight typed in `unit`, rounded to 2 decimals. */
export function weightToKg(value: number, unit: WeightUnit): number {
  return unit === "kg" ? value : roundToTwoDecimals(value * KG_PER_LB)
}

/** The stored kg as shown in `unit`; lb takes 1 decimal, which round-trips through `weightToKg`. */
export function weightFromKg(kg: number, unit: WeightUnit): number {
  return unit === "kg" ? kg : roundToOneDecimal(kg / KG_PER_LB)
}

/** The cm stored for a length typed in `unit`, rounded to 2 decimals. */
export function lengthToCm(value: number, unit: LengthUnit): number {
  return unit === "cm" ? value : roundToTwoDecimals(value * CM_PER_IN)
}

/** The stored cm as shown in `unit`; in takes 1 decimal, which round-trips through `lengthToCm`. */
export function lengthFromCm(cm: number, unit: LengthUnit): number {
  return unit === "cm" ? cm : roundToOneDecimal(cm / CM_PER_IN)
}

export type FeetInches = { feet: number; inches: number }

/** The whole cm stored for a height typed as feet and inches. */
export function feetInchesToCm(feet: number, inches: number): number {
  return Math.round((feet * IN_PER_FT + inches) * CM_PER_IN)
}

/** A height in cm as feet and whole inches; feet and inches typed and saved read back unchanged, though two neighboring cm can share one pair. */
export function cmToFeetInches(cm: number): FeetInches {
  const totalInches = Math.round(cm / CM_PER_IN)

  return {
    feet: Math.floor(totalInches / IN_PER_FT),
    inches: totalInches % IN_PER_FT,
  }
}

export type DisplayLimit = { max: number; min: number }

/**
 * A kg limit in `unit`, narrowed to 1 decimal inward so any value inside it stores within the kg limit.
 * Metric limits are returned as they are.
 */
export function weightLimit(field: "weightKg", unit: WeightUnit): DisplayLimit {
  const { max, min } = MEASUREMENT_LIMITS[field]

  return unit === "kg"
    ? { max, min }
    : {
        max: floorToOneDecimal(max / KG_PER_LB),
        min: ceilToOneDecimal(min / KG_PER_LB),
      }
}

/** A cm limit in `unit`, narrowed like `weightLimit`. */
export function lengthLimit(field: "waistCm", unit: LengthUnit): DisplayLimit {
  const { max, min } = MEASUREMENT_LIMITS[field]

  return unit === "cm"
    ? { max, min }
    : {
        max: floorToOneDecimal(max / CM_PER_IN),
        min: ceilToOneDecimal(min / CM_PER_IN),
      }
}

/** The height limit in feet and inches, narrowed inward to whole inches. */
export function heightLimitFeetInches(): { max: FeetInches; min: FeetInches } {
  const toFeetInches = (totalInches: number): FeetInches => ({
    feet: Math.floor(totalInches / IN_PER_FT),
    inches: totalInches % IN_PER_FT,
  })

  return {
    max: toFeetInches(Math.floor(HEIGHT_CM_LIMIT.max / CM_PER_IN)),
    min: toFeetInches(Math.ceil(HEIGHT_CM_LIMIT.min / CM_PER_IN)),
  }
}

// Integer tenths keep 661.3 from becoming 661.2999… before the floor.
function floorToOneDecimal(value: number): number {
  return Math.floor(Math.round(value * 1e6) / 1e5) / 10
}

function ceilToOneDecimal(value: number): number {
  return Math.ceil(Math.round(value * 1e6) / 1e5) / 10
}
