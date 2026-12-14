import type { JointKey } from "@contracts/measurements"
import { jointMetricLabel } from "@domain/joints"
import { DISPLAYED_DECIMALS } from "@domain/week-comparison"
import { unitOfMetric, type Units } from "@/lib/units"

export type CatalogEntry = {
  /** Unit of the Variation chip. */
  changeUnit: string
  /** Decimals shown; the Variation's "Estável" rule rounds to the same. */
  decimals: number
  label: string
  /** Unit shown next to values. */
  unit: string
}

type CatalogSpec = Omit<CatalogEntry, "decimals">

const SPECS = {
  weightKg: { changeUnit: "kg", label: "Peso", unit: "kg" },
  bodyFatPercentage: { changeUnit: "p.p.", label: "Gordura", unit: "%" },
  musclePercentage: { changeUnit: "p.p.", label: "Músculo", unit: "%" },
  waistCm: { changeUnit: "cm", label: "Cintura", unit: "cm" },
  restingMetabolismKcal: {
    changeUnit: "kcal",
    label: "Metabolismo",
    unit: "kcal",
  },
  sleepHours: { changeUnit: "h", label: "Sono", unit: "h" },
  disposition: { changeUnit: "pts", label: "Disposição", unit: "/5" },
  energy: { changeUnit: "pts", label: "Energia", unit: "/5" },
  alcohol: { changeUnit: "pts", label: "Álcool", unit: "/3" },
} satisfies Record<string, CatalogSpec>

export type CatalogMetricKey = keyof typeof SPECS

/** Label, units and displayed precision of every metric the screens show. */
export const METRIC_CATALOG = Object.fromEntries(
  Object.entries(SPECS).map(([key, spec]) => [
    key,
    { ...spec, decimals: DISPLAYED_DECIMALS[key as CatalogMetricKey] },
  ]),
) as Record<CatalogMetricKey, CatalogEntry>

/** The catalog entry of a joint's pain level. */
export function jointCatalogEntry(joint: JointKey): CatalogEntry {
  return {
    changeUnit: "pts",
    decimals: 1,
    label: jointMetricLabel(joint),
    unit: "/5",
  }
}

/** The entry with the units of the account for a weight or a length metric; any other entry is returned as it is. */
export function withAccountUnits<T extends { unit: string }>(
  key: string,
  entry: T,
  units: Units,
): T {
  const unit = unitOfMetric(key, units)

  if (unit === null) {
    return entry
  }

  return "changeUnit" in entry
    ? { ...entry, changeUnit: unit, unit }
    : { ...entry, unit }
}
