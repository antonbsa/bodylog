import { calculateDerivedValues } from "../../../../../domain/measurement"
import type { CollectorMeasurementsResponse } from "../../../../../contracts/measurements"
import type { MeasurementRepository } from "../../db/repositories/measurements"
import { assertDateBounds, type DateBounds } from "./date-bounds"

/** Lists the user's measurements oldest first for the collector HTTP route and the MCP tool; throws the `INVALID_DATE` validation error for a malformed bound. */
export async function listCollectorMeasurements(
  measurements: MeasurementRepository,
  heightCm: number | null,
  { from, to }: DateBounds,
): Promise<CollectorMeasurementsResponse> {
  assertDateBounds({ from, to })

  const records = await measurements.list({
    ...(from === null ? {} : { from }),
    ...(to === null ? {} : { to }),
    order: "asc",
  })
  return {
    count: records.length,
    filters: { from, to },
    heightCm,
    // Fields are listed one by one so the contract clients rely on changes only on purpose.
    items: records.map((measurement) => ({
      date: measurement.date,
      weightKg: measurement.weightKg,
      bodyFatPercentage: measurement.bodyFatPercentage,
      musclePercentage: measurement.musclePercentage,
      restingMetabolismKcal: measurement.restingMetabolismKcal,
      waistCm: measurement.waistCm,
      sleepHours: measurement.sleepHours,
      disposition: measurement.disposition,
      energy: measurement.energy,
      alcohol: measurement.alcohol,
      offProtocol: measurement.offProtocol,
      sick: measurement.sick,
      jointPain: measurement.jointPain,
      notes: measurement.notes,
      derived: calculateDerivedValues(measurement, heightCm),
      createdAt: measurement.createdAt,
      updatedAt: measurement.updatedAt,
    })),
  }
}
