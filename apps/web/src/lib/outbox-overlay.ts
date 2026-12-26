import { getWeekRange } from "@domain/week-range"
import { calculateDerivedValues } from "@domain/measurement"
import type { HistoryWeek } from "@contracts/history"
import type {
  ListedMeasurement,
  Measurement,
  MeasurementInput,
  MeasurementLookup,
} from "@contracts/measurements"
import type { TrendPoint } from "@contracts/trends"
import type { OutboxEntry } from "@/lib/outbox"

/** How the outbox changes a record on screen: a save or delete waiting to sync, or a change that failed and kept its values. */
export type PendingMark = "delete" | "failed" | "save"

export type MarkedMeasurement = ListedMeasurement & { pending?: PendingMark }

export type MarkedWeek = Omit<HistoryWeek, "measurements"> & {
  measurements: MarkedMeasurement[]
  /** A change in this week is still to sync, so the server's averages do not include it yet. */
  hasPendingChange: boolean
}

export type MarkedTrendPoint = TrendPoint & { pending?: true }

/** The id a record shown only from the outbox carries; it never reaches the server. */
export const pendingRecordId = (date: string) => `pending:${date}`

export const isPendingRecordId = (id: string) => id.startsWith("pending:")

function markOf(entry: OutboxEntry): PendingMark {
  return entry.status === "failed"
    ? "failed"
    : entry.op === "delete"
      ? "delete"
      : "save"
}

/** A saved entry's values shaped as a stored record; ids and times come from the server record it is based on, when there is one. */
export function measurementFromEntry(
  entry: OutboxEntry,
  current: Measurement | null,
): Measurement {
  const input = entry.input as MeasurementInput
  const stamp = current?.updatedAt ?? entry.baseUpdatedAt ?? ""

  return {
    alcohol: input.alcohol ?? null,
    bodyFatPercentage: input.bodyFatPercentage ?? null,
    createdAt: current?.createdAt ?? stamp,
    date: entry.date,
    disposition: input.disposition ?? null,
    energy: input.energy ?? null,
    id: current?.id ?? entry.id ?? pendingRecordId(entry.date),
    jointPain: Object.fromEntries(
      Object.entries(input.jointPain ?? {}).filter(
        ([, level]) => level != null,
      ),
    ),
    musclePercentage: input.musclePercentage ?? null,
    notes: input.notes ?? null,
    offProtocol: input.offProtocol ? true : null,
    restingMetabolismKcal: input.restingMetabolismKcal ?? null,
    sick: input.sick ? true : null,
    sleepHours: input.sleepHours ?? null,
    updatedAt: stamp,
    waistCm: input.waistCm ?? null,
    weightKg: input.weightKg,
  }
}

function listed(
  entry: OutboxEntry,
  current: Measurement | null,
  heightCm: number | null,
): ListedMeasurement {
  const measurement = measurementFromEntry(entry, current)

  return {
    ...measurement,
    derived: calculateDerivedValues(measurement, heightCm),
  }
}

/** The date's record as Entry shows it: a queued save's values, or no record for a queued delete. */
export function overlayLookup(
  entry: OutboxEntry | undefined,
  lookup: MeasurementLookup | null,
  heightCm: number | null,
): MeasurementLookup | null {
  if (!entry) {
    return lookup
  }

  if (entry.op === "delete") {
    return entry.status === "pending" ? null : lookup
  }

  return {
    heightCm: lookup?.heightCm ?? heightCm,
    item: measurementFromEntry(entry, lookup?.item ?? null),
  }
}

const byDateDescending = (a: { date: string }, b: { date: string }) =>
  b.date.localeCompare(a.date)

/** The records of a recent-days list with queued saves in place; a queued delete leaves its record, since only the server's averages are final. */
export function overlayRecentRecords(
  records: ListedMeasurement[],
  entries: readonly OutboxEntry[],
  today: string,
  heightCm: number | null,
  limit: number,
): ListedMeasurement[] {
  const saves = entries.filter(
    (entry) =>
      entry.op === "put" && entry.status === "pending" && entry.date <= today,
  )

  if (saves.length === 0) {
    return records
  }

  const replaced = new Map(records.map((record) => [record.date, record]))

  for (const entry of saves) {
    replaced.set(
      entry.date,
      listed(entry, replaced.get(entry.date) ?? null, heightCm),
    )
  }

  return [...replaced.values()].sort(byDateDescending).slice(0, limit)
}

function emptyWeek(
  weekStartDate: string,
  weekEndDate: string,
  today: string,
): HistoryWeek["summary"] {
  return {
    averages: {
      alcohol: null,
      bmi: null,
      bodyFatKg: null,
      bodyFatPercentage: null,
      disposition: null,
      energy: null,
      jointPain: {},
      muscleKg: null,
      musclePercentage: null,
      restingMetabolismKcal: null,
      sleepHours: null,
      waistCm: null,
      weightKg: null,
    },
    eventDays: { alcohol: 0, jointPain: {}, offProtocol: 0, sick: 0 },
    isCurrentWeek: today >= weekStartDate && today <= weekEndDate,
    isPartialWeek: today >= weekStartDate && today < weekEndDate,
    measurementCount: 0,
    recordedDates: [],
    weekEndDate,
    weekStartDate,
  }
}

/**
 * History's weeks with the outbox's changes in place and marked.
 * The server's averages and counts stay as they are; a week with a change still to sync says so.
 */
export function overlayHistoryWeeks(
  weeks: HistoryWeek[],
  entries: readonly OutboxEntry[],
  today: string,
  heightCm: number | null,
): MarkedWeek[] {
  const marked: MarkedWeek[] = weeks.map((week) => ({
    ...week,
    hasPendingChange: false,
    measurements: week.measurements,
  }))
  const oldestLoaded = weeks.at(-1)?.summary.weekStartDate

  for (const entry of entries) {
    const { weekEndDate, weekStartDate } = getWeekRange(entry.date)
    let week = marked.find(
      (item) => item.summary.weekStartDate === weekStartDate,
    )

    if (!week) {
      // A week the server has no record in yet shows up once it is inside the loaded range.
      if (
        entry.op === "delete" ||
        (oldestLoaded && weekStartDate < oldestLoaded)
      ) {
        continue
      }

      week = {
        hasPendingChange: false,
        measurements: [],
        summary: emptyWeek(weekStartDate, weekEndDate, today),
      }
      marked.push(week)
      marked.sort((a, b) =>
        b.summary.weekStartDate.localeCompare(a.summary.weekStartDate),
      )
    }

    const current = week.measurements.find((item) => item.date === entry.date)
    const mark = markOf(entry)

    week.hasPendingChange ||= entry.status === "pending"

    if (entry.op === "delete") {
      week.measurements = week.measurements.map((item) =>
        item.date === entry.date ? { ...item, pending: mark } : item,
      )
      continue
    }

    const next: MarkedMeasurement = {
      ...listed(entry, current ?? null, heightCm),
      pending: mark,
    }

    week.measurements = [
      ...week.measurements.filter((item) => item.date !== entry.date),
      next,
    ].sort(byDateDescending)
  }

  return marked
}

/** Whether any pending change falls in a week the server's averages cover; failed changes never sync, so they don't count. */
export function hasPendingChangeIn(
  entries: readonly OutboxEntry[],
  weekStartDate: string,
  weekEndDate: string,
): boolean {
  return entries.some(
    (entry) =>
      entry.status === "pending" &&
      entry.date >= weekStartDate &&
      entry.date <= weekEndDate,
  )
}

/** Trends' points with queued saves in place and flagged; the line charts leave flagged points out of their averages. */
export function overlayTrendPoints(
  points: TrendPoint[],
  entries: readonly OutboxEntry[],
  heightCm: number | null,
): MarkedTrendPoint[] {
  const saves = entries.filter((entry) => entry.op === "put")

  if (saves.length === 0) {
    return points
  }

  const byDate = new Map<string, MarkedTrendPoint>(
    points.map((point) => [point.date, point]),
  )

  for (const entry of saves) {
    const record = listed(entry, null, heightCm)

    byDate.set(entry.date, {
      alcohol: record.alcohol,
      bmi: record.derived.bmi,
      bodyFatPercentage: record.bodyFatPercentage,
      date: entry.date,
      disposition: record.disposition,
      energy: record.energy,
      jointPain: record.jointPain,
      musclePercentage: record.musclePercentage,
      offProtocol: record.offProtocol,
      pending: true,
      restingMetabolismKcal: record.restingMetabolismKcal,
      sick: record.sick,
      sleepHours: record.sleepHours,
      waistCm: record.waistCm,
      weightKg: record.weightKg,
    })
  }

  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}
