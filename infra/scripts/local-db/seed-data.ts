import {
  DEFAULT_PREVIOUS_WEEKS,
  addDays,
  differenceInDays,
  startOfMondayWeek,
  toIsoDate,
} from "./dates"
import type { SeedMeasurement } from "./types"

// Fixed lists keep sleep and disposition varied, not monotonic, and deterministic by dayIndex.
const previousWeekSleepHours = [7.5, 6.2, 8.1, 6.8, 7.0, 8.4, 7.3]
const previousWeekDispositions = [3, 4, 5, 2, 4, 5, 3]
const currentWeekSleepHours = [6.9, 7.7, 6.0, 8.5, 7.2, 6.5, 7.8]
const currentWeekDispositions = [4, 3, 2, 5, 4, 1, 5]

export function buildDefaultSeedMeasurements(
  today: Date,
  previousWeeks = DEFAULT_PREVIOUS_WEEKS,
): SeedMeasurement[] {
  const currentWeekStart = startOfMondayWeek(today)

  return [
    ...Array.from({ length: previousWeeks }, (_, index) =>
      previousWeekMeasurements(
        addDays(currentWeekStart, -7 * (previousWeeks - index)),
        previousWeeks - index,
      ),
    ).flat(),
    ...currentWeekMeasurements(currentWeekStart, today),
  ]
}

/** `weeksAgo` 1 is the week right before the current one; older weeks drift further from the current values. */
function previousWeekMeasurements(
  weekStart: Date,
  weeksAgo: number,
): SeedMeasurement[] {
  const sleepOffset = weeksAgo - 1

  return Array.from({ length: 7 }, (_, dayIndex) => {
    const date = toIsoDate(addDays(weekStart, dayIndex))
    const rotated = (dayIndex + sleepOffset) % 7

    return {
      date,
      weightKg: roundMetric(72.6 + weeksAgo * 0.8 - dayIndex * 0.08),
      bodyFatPercentage: roundMetric(15.7 + weeksAgo * 0.7 - dayIndex * 0.05),
      musclePercentage: roundMetric(43.1 - weeksAgo * 0.5 + dayIndex * 0.03),
      restingMetabolismKcal: 1700 - weeksAgo * 20 + dayIndex * 2,
      waistCm: roundMetric(83 + weeksAgo - dayIndex * 0.1),
      sleepHours: previousWeekSleepHours[rotated],
      disposition: previousWeekDispositions[rotated],
    }
  })
}

function currentWeekMeasurements(
  weekStart: Date,
  today: Date,
): SeedMeasurement[] {
  const daysAvailable = differenceInDays(today, weekStart) + 1

  return Array.from({ length: daysAvailable }, (_, dayIndex) => {
    const date = toIsoDate(addDays(weekStart, dayIndex))
    const measurement = {
      date,
      weightKg: roundMetric(72.6 - dayIndex * 0.06),
      bodyFatPercentage: roundMetric(15.7 - dayIndex * 0.04),
      musclePercentage: roundMetric(43.1 + dayIndex * 0.04),
      restingMetabolismKcal: 1700 + dayIndex * 3,
      waistCm: roundMetric(83 - dayIndex * 0.1),
      sleepHours: currentWeekSleepHours[dayIndex],
      disposition: currentWeekDispositions[dayIndex],
    }

    if (dayIndex === 1) {
      return {
        ...measurement,
        bodyFatPercentage: null,
        restingMetabolismKcal: null,
        waistCm: null,
        sleepHours: null,
        disposition: null,
      }
    }

    return measurement
  })
}

function roundMetric(value: number): number {
  return Math.round(value * 100) / 100
}
