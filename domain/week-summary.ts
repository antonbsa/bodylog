import { calculateDerivedValues } from "./measurement"
import { occurrenceLevel, type EventMetricKey } from "./event-metrics"
import { JOINT_KEYS, jointMetricKey, type JointMetricKey } from "./joints"
import type {
  JointPainAverages,
  MetricAverages,
  WeekEventDays,
  WeeklyAverages,
} from "../contracts/dashboard"
import type { JointKey, Measurement } from "../contracts/measurements"
import { average } from "./numeric"
import type { WeekRange } from "./week-range"

export type { WeeklyAverages }

export const weeklyAverageMetricKeys = [
  "weightKg",
  "bmi",
  "bodyFatPercentage",
  "bodyFatKg",
  "musclePercentage",
  "muscleKg",
  "restingMetabolismKcal",
  "waistCm",
  "sleepHours",
  "disposition",
  "energy",
  "alcohol",
] as const satisfies readonly (keyof MetricAverages)[]

type WeekSummaryOptions = {
  currentDate: string
  heightCm: number | null
  isCurrentWeek: boolean
}

type MetricAccumulator = {
  values: number[]
}

/**
 * Value object encapsulating weekly average calculation rules: only
 * existing measurements count, missing optional values are ignored per
 * metric, and an average is null when no values are available.
 * Event metrics are also counted in days (ADR 0073).
 */
export class WeekSummary {
  readonly weekStartDate: string
  readonly weekEndDate: string
  readonly measurementCount: number
  readonly recordedDates: string[]
  readonly isCurrentWeek: boolean
  readonly isPartialWeek: boolean
  readonly averages: WeeklyAverages
  readonly eventDays: WeekEventDays

  private constructor(fields: {
    averages: WeeklyAverages
    eventDays: WeekEventDays
    isCurrentWeek: boolean
    isPartialWeek: boolean
    measurementCount: number
    recordedDates: string[]
    weekEndDate: string
    weekStartDate: string
  }) {
    this.weekStartDate = fields.weekStartDate
    this.weekEndDate = fields.weekEndDate
    this.measurementCount = fields.measurementCount
    this.recordedDates = fields.recordedDates
    this.isCurrentWeek = fields.isCurrentWeek
    this.isPartialWeek = fields.isPartialWeek
    this.averages = fields.averages
    this.eventDays = fields.eventDays
  }

  static forRange(
    measurements: Measurement[],
    range: WeekRange,
    options: WeekSummaryOptions,
  ): WeekSummary {
    const weeklyMeasurements = measurements.filter(
      (measurement) =>
        measurement.date >= range.weekStartDate &&
        measurement.date <= range.weekEndDate,
    )

    return new WeekSummary({
      averages: calculateWeeklyAverages(weeklyMeasurements, options.heightCm),
      eventDays: countEventDays(weeklyMeasurements),
      isCurrentWeek: options.isCurrentWeek,
      isPartialWeek:
        options.isCurrentWeek && options.currentDate < range.weekEndDate,
      measurementCount: weeklyMeasurements.length,
      recordedDates: weeklyMeasurements
        .map((measurement) => measurement.date)
        .sort(),
      weekEndDate: range.weekEndDate,
      weekStartDate: range.weekStartDate,
    })
  }
}

function countEventDays(measurements: Measurement[]): WeekEventDays {
  const levelsOf = (key: EventMetricKey | JointMetricKey) =>
    measurements
      .map((measurement) => occurrenceLevel(measurement, key))
      .filter((level) => level !== null)
  const jointPain: WeekEventDays["jointPain"] = {}

  for (const joint of JOINT_KEYS) {
    const levels = levelsOf(jointMetricKey(joint))

    if (levels.length > 0) {
      jointPain[joint] = {
        days: levels.length,
        highestLevel: Math.max(...levels),
      }
    }
  }

  return {
    alcohol: levelsOf("alcohol").length,
    jointPain,
    offProtocol: levelsOf("offProtocol").length,
    sick: levelsOf("sick").length,
  }
}

function calculateWeeklyAverages(
  measurements: Measurement[],
  heightCm: number | null,
): WeeklyAverages {
  const accumulators = createMetricAccumulators()
  const jointValues = new Map<JointKey, number[]>()

  for (const measurement of measurements) {
    const derivedValues = calculateDerivedValues(measurement, heightCm)

    accumulators.weightKg.values.push(measurement.weightKg)
    addOptionalValue(accumulators.bmi, derivedValues.bmi)
    addOptionalValue(
      accumulators.bodyFatPercentage,
      measurement.bodyFatPercentage,
    )
    addOptionalValue(accumulators.bodyFatKg, derivedValues.bodyFatKg)
    addOptionalValue(
      accumulators.musclePercentage,
      measurement.musclePercentage,
    )
    addOptionalValue(accumulators.muscleKg, derivedValues.muscleKg)
    addOptionalValue(
      accumulators.restingMetabolismKcal,
      measurement.restingMetabolismKcal,
    )
    addOptionalValue(accumulators.waistCm, measurement.waistCm)
    addOptionalValue(accumulators.sleepHours, measurement.sleepHours)
    addOptionalValue(accumulators.disposition, measurement.disposition)
    addOptionalValue(accumulators.energy, measurement.energy)
    addOptionalValue(accumulators.alcohol, measurement.alcohol)

    for (const joint of JOINT_KEYS) {
      const level = measurement.jointPain[joint]

      if (level !== undefined) {
        const values = jointValues.get(joint) ?? []

        values.push(level)
        jointValues.set(joint, values)
      }
    }
  }

  const jointPain: JointPainAverages = {}

  for (const [joint, values] of jointValues) {
    jointPain[joint] = average(values) as number
  }

  return {
    ...weeklyAverageMetricKeys.reduce<MetricAverages>(
      (averages, metricKey) => ({
        ...averages,
        [metricKey]: average(accumulators[metricKey].values),
      }),
      createEmptyAverages(),
    ),
    jointPain,
  }
}

function createMetricAccumulators(): Record<
  keyof MetricAverages,
  MetricAccumulator
> {
  return {
    weightKg: { values: [] },
    bmi: { values: [] },
    bodyFatPercentage: { values: [] },
    bodyFatKg: { values: [] },
    musclePercentage: { values: [] },
    muscleKg: { values: [] },
    restingMetabolismKcal: { values: [] },
    waistCm: { values: [] },
    sleepHours: { values: [] },
    disposition: { values: [] },
    energy: { values: [] },
    alcohol: { values: [] },
  }
}

function createEmptyAverages(): MetricAverages {
  return {
    weightKg: null,
    bmi: null,
    bodyFatPercentage: null,
    bodyFatKg: null,
    musclePercentage: null,
    muscleKg: null,
    restingMetabolismKcal: null,
    waistCm: null,
    sleepHours: null,
    disposition: null,
    energy: null,
    alcohol: null,
  }
}

function addOptionalValue(
  accumulator: MetricAccumulator,
  value: number | null,
): void {
  if (value !== null) {
    accumulator.values.push(value)
  }
}
