import type { Measurement } from "./measurement"
import { JOINT_KEYS } from "../../../../domain/joints"
import type { JointPainAverages } from "../../../../types/dashboard"
import type { JointKey } from "../../../../types/measurements"
import { roundToTwoDecimals } from "../../../../domain/numeric"
import type { WeekRange } from "./week-range"

type MetricAverages = {
  weightKg: number | null
  bmi: number | null
  bodyFatPercentage: number | null
  bodyFatKg: number | null
  musclePercentage: number | null
  muscleKg: number | null
  restingMetabolismKcal: number | null
  waistCm: number | null
  sleepHours: number | null
  disposition: number | null
  energy: number | null
  alcohol: number | null
}

export type WeeklyAverages = MetricAverages & { jointPain: JointPainAverages }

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
 */
export class WeekSummary {
  readonly weekStartDate: string
  readonly weekEndDate: string
  readonly measurementCount: number
  readonly recordedDates: string[]
  readonly isCurrentWeek: boolean
  readonly isPartialWeek: boolean
  readonly averages: WeeklyAverages

  private constructor(fields: {
    averages: WeeklyAverages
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

function calculateWeeklyAverages(
  measurements: Measurement[],
  heightCm: number | null,
): WeeklyAverages {
  const accumulators = createMetricAccumulators()
  const jointValues = new Map<JointKey, number[]>()

  for (const measurement of measurements) {
    const derivedValues = measurement.getDerivedValues(heightCm)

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
        jointValues.set(joint, [...(jointValues.get(joint) ?? []), level])
      }
    }
  }

  const jointPain: JointPainAverages = {}

  for (const [joint, values] of jointValues) {
    jointPain[joint] = average(values) ?? undefined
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

function average(values: number[]): number | null {
  if (values.length === 0) {
    return null
  }

  return roundToTwoDecimals(
    values.reduce((total, value) => total + value, 0) / values.length,
  )
}
