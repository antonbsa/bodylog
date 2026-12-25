import { daysBetween } from "@domain/date"
import type { TrendPoint } from "@contracts/trends"
import type { OutboxEntry } from "@/lib/outbox"
import { overlayTrendPoints } from "@/lib/outbox-overlay"

export type LastWaist = { ageInDays: number; waistCm: number }

/** Whether a week has passed without a waist; it ends at two weeks so the highlight never becomes permanent. */
export function isWaistDue(last: LastWaist | null): boolean {
  return last !== null && last.ageInDays >= 7 && last.ageInDays < 14
}

/** The latest waist recorded before `date`, queued changes included, and its age in days on that date; null with none. */
export function lastWaistBefore(
  points: TrendPoint[],
  entries: readonly OutboxEntry[],
  date: string,
): LastWaist | null {
  // The overlay keeps the point of a queued delete, which Entry already shows as gone.
  const deletedDates = entries
    .filter((entry) => entry.op === "delete" && entry.status === "pending")
    .map((entry) => entry.date)
  let last: LastWaist | null = null

  for (const point of overlayTrendPoints(points, entries, null)) {
    if (
      point.waistCm !== null &&
      point.date < date &&
      !deletedDates.includes(point.date)
    ) {
      last = {
        ageInDays: daysBetween(point.date, date),
        waistCm: point.waistCm,
      }
    }
  }

  return last
}
