import { daysBetween } from "@domain/date"
import type { OutboxEntry } from "@/lib/outbox"

export type LastWaist = { ageInDays: number; waistCm: number }

/** Whether a week has passed without a waist; it ends at two weeks so the highlight never becomes permanent. */
export function isWaistDue(last: LastWaist | null): boolean {
  return last !== null && last.ageInDays >= 7 && last.ageInDays < 14
}

/** The latest waist recorded before `date`, queued changes included, and its age in days on that date; null with none. */
export function lastWaistBefore(
  records: readonly { date: string; waistCm: number | null }[],
  entries: readonly OutboxEntry[],
  date: string,
): LastWaist | null {
  const waists = new Map(records.map((item) => [item.date, item.waistCm]))

  for (const entry of entries) {
    if (entry.op === "put") {
      waists.set(entry.date, entry.input?.waistCm ?? null)
    } else if (entry.status === "pending") {
      waists.delete(entry.date)
    }
  }

  let last: { date: string; waistCm: number } | null = null

  for (const [recordDate, waistCm] of waists) {
    if (
      waistCm !== null &&
      recordDate < date &&
      (last === null || recordDate > last.date)
    ) {
      last = { date: recordDate, waistCm }
    }
  }

  return (
    last && {
      ageInDays: daysBetween(last.date, date),
      waistCm: last.waistCm,
    }
  )
}
