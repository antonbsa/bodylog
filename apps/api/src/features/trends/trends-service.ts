import type { MeasurementRepository } from "../../db/repositories/measurements"
import { calculateDerivedValues } from "@domain/measurement"
import type { TrendsResponse } from "@contracts/trends"

export type TrendsRepository = Pick<MeasurementRepository, "list">

/** Every measurement, oldest first, so the client can window and average without paging. */
export async function getTrends(
  repository: TrendsRepository,
  config: { heightCm: number | null },
): Promise<TrendsResponse> {
  const measurements = await repository.list()

  return {
    points: measurements
      .map((measurement) => ({
        bmi: calculateDerivedValues(measurement, config.heightCm).bmi,
        bodyFatPercentage: measurement.bodyFatPercentage,
        date: measurement.date,
        disposition: measurement.disposition,
        energy: measurement.energy,
        alcohol: measurement.alcohol,
        jointPain: measurement.jointPain,
        musclePercentage: measurement.musclePercentage,
        offProtocol: measurement.offProtocol,
        restingMetabolismKcal: measurement.restingMetabolismKcal,
        sick: measurement.sick,
        sleepHours: measurement.sleepHours,
        waistCm: measurement.waistCm,
        weightKg: measurement.weightKg,
      }))
      .sort((left, right) => left.date.localeCompare(right.date)),
  }
}
