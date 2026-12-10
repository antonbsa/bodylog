import type { MeasurementRepository } from "../../db/repositories/measurements"
import type { WeeklyDashboard } from "../../../../../contracts/dashboard"
import {
  getPreviousWeekRange,
  getWeekRange,
} from "../../../../../domain/week-range"
import { WeekSummary } from "../../../../../domain/week-summary"

type WeeklyDashboardConfig = {
  currentDate: string
  heightCm: number | null
}

export type WeeklyDashboardRepository = Pick<MeasurementRepository, "list">

export async function getWeeklyDashboard(
  repository: WeeklyDashboardRepository,
  config: WeeklyDashboardConfig,
): Promise<WeeklyDashboard> {
  const measurements = await repository.list()
  const currentRange = getWeekRange(config.currentDate)
  const previousRange = getPreviousWeekRange(currentRange.weekStartDate)

  const current = WeekSummary.forRange(measurements, currentRange, {
    currentDate: config.currentDate,
    heightCm: config.heightCm,
    isCurrentWeek: true,
  })
  const previous = WeekSummary.forRange(measurements, previousRange, {
    currentDate: config.currentDate,
    heightCm: config.heightCm,
    isCurrentWeek: false,
  })

  return { current, previous }
}
