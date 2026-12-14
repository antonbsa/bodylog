import type { SessionUser } from "@contracts/auth"
import {
  lengthFromCm,
  lengthToCm,
  weightFromKg,
  weightToKg,
  type LengthUnit,
  type WeightUnit,
} from "@domain/units"

/** The units an account shows and collects values in (ADR 0057). */
export type Units = { length: LengthUnit; weight: WeightUnit }

export const METRIC_UNITS: Units = { length: "cm", weight: "kg" }

/** The account's units; metric while the session isn't loaded. */
export function unitsOf(
  user: Pick<SessionUser, "lengthUnit" | "weightUnit"> | null | undefined,
): Units {
  return user
    ? { length: user.lengthUnit, weight: user.weightUnit }
    : METRIC_UNITS
}

/** Which unit family a stored value belongs to; null for values that are not a weight or a length. */
type Dimension = "length" | "weight"

const DIMENSIONS: Record<string, Dimension> = {
  bodyFatKg: "weight",
  muscleKg: "weight",
  waistCm: "length",
  weightKg: "weight",
}

/** The metric keys whose stored value is a weight or a length, so they follow the account's units. */
export function dimensionOf(key: string): Dimension | null {
  return DIMENSIONS[key] ?? null
}

/** The unit a metric key is shown in, or null when it has no weight or length unit. */
export function unitOfMetric(key: string, units: Units): string | null {
  const dimension = dimensionOf(key)

  return dimension === null ? null : units[dimension]
}

/** A stored kg or cm value as shown in the account's units; other metrics pass through. */
export function toDisplayValue(
  key: string,
  value: number,
  units: Units,
): number {
  const dimension = dimensionOf(key)

  return dimension === "weight"
    ? weightFromKg(value, units.weight)
    : dimension === "length"
      ? lengthFromCm(value, units.length)
      : value
}

/** `toDisplayValue` for a value that may be missing. */
export function toDisplayValueOrNull(
  key: string,
  value: number | null | undefined,
  units: Units,
): number | null {
  return value == null ? null : toDisplayValue(key, value, units)
}

/** A value typed in the account's units as the kg or cm to store. */
export function fromDisplayValue(
  key: string,
  value: number,
  units: Units,
): number {
  const dimension = dimensionOf(key)

  return dimension === "weight"
    ? weightToKg(value, units.weight)
    : dimension === "length"
      ? lengthToCm(value, units.length)
      : value
}
