import * as z from "zod"
import { WeekSummary } from "./dashboard"
import { ListedMeasurement } from "./measurements"

export const HistoryMeasurement = ListedMeasurement
export type HistoryMeasurement = z.infer<typeof HistoryMeasurement>

export const HistoryWeek = z.strictObject({
  summary: WeekSummary,
  /** Newest first. */
  measurements: z.array(HistoryMeasurement),
})
export type HistoryWeek = z.infer<typeof HistoryWeek>

/** Response of `GET /api/history/weeks`; `nextBefore` is the `before` of the next older page, or null on the last page. */
export const HistoryWeeksPage = z.strictObject({
  weeks: z.array(HistoryWeek),
  nextBefore: z.string().nullable(),
})
export type HistoryWeeksPage = z.infer<typeof HistoryWeeksPage>
