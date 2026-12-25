import type { JointKey } from "@contracts/measurements"
import { DISPLAYED_DECIMALS } from "@domain/week-comparison"
import type { MessageKey, Translate } from "@domain/messages"
import { unitOfMetric, type Units } from "@/lib/units"

export type CatalogEntry = {
  /** Unit of the Variation chip. */
  changeUnit: string
  /** Decimals shown; the Variation's "Estável" rule rounds to the same. */
  decimals: number
  label: (t: Translate) => string
  /** Unit shown next to values. */
  unit: string
}

type CatalogSpec = Omit<CatalogEntry, "decimals" | "label"> & {
  labelKey: MessageKey
}

const SPECS = {
  weightKg: { changeUnit: "kg", labelKey: "metric.weightKg", unit: "kg" },
  bodyFatPercentage: {
    changeUnit: "p.p.",
    labelKey: "metric.bodyFatPercentage",
    unit: "%",
  },
  musclePercentage: {
    changeUnit: "p.p.",
    labelKey: "metric.musclePercentage",
    unit: "%",
  },
  waistCm: { changeUnit: "cm", labelKey: "metric.waistCm", unit: "cm" },
  restingMetabolismKcal: {
    changeUnit: "kcal",
    labelKey: "metric.restingMetabolismKcal",
    unit: "kcal",
  },
  sleepHours: { changeUnit: "h", labelKey: "metric.sleepHours", unit: "h" },
  disposition: {
    changeUnit: "pts",
    labelKey: "metric.disposition",
    unit: "/5",
  },
  energy: { changeUnit: "pts", labelKey: "metric.energy", unit: "/5" },
  alcohol: { changeUnit: "pts", labelKey: "metric.alcohol", unit: "/3" },
} satisfies Record<string, CatalogSpec>

export type CatalogMetricKey = keyof typeof SPECS

/** Label, units and displayed precision of every metric the screens show. */
export const METRIC_CATALOG = Object.fromEntries(
  Object.entries(SPECS).map(([key, { labelKey, ...spec }]) => [
    key,
    {
      ...spec,
      decimals: DISPLAYED_DECIMALS[key as CatalogMetricKey],
      label: (t: Translate) => t(labelKey),
    },
  ]),
) as Record<CatalogMetricKey, CatalogEntry>

/** The catalog entry of a joint's pain level. */
export function jointCatalogEntry(joint: JointKey): CatalogEntry {
  return {
    changeUnit: "pts",
    decimals: 1,
    label: (t) =>
      t("metric.jointPainOf", { joint: t(`joint.${joint}` as const) }),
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
