import { addDays } from "./date"

export type WeekRange = {
  weekStartDate: string
  weekEndDate: string
}

export function getWeekRange(date: string): WeekRange {
  const dayOfWeek = new Date(`${date}T00:00:00.000Z`).getUTCDay()
  const weekStartDate = addDays(date, -((dayOfWeek + 6) % 7))

  return { weekStartDate, weekEndDate: addDays(weekStartDate, 6) }
}

export function getPreviousWeekRange(weekStartDate: string): WeekRange {
  const previousWeekStart = addDays(weekStartDate, -7)

  return {
    weekStartDate: previousWeekStart,
    weekEndDate: addDays(previousWeekStart, 6),
  }
}
