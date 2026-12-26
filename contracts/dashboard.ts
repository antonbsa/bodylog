import * as z from "zod"
import { JointKey } from "./measurements"

/** Average level of each joint with a recorded level in the week; a joint without one is absent. */
export const JointPainAverages = z.partialRecord(JointKey, z.number())
export type JointPainAverages = z.infer<typeof JointPainAverages>

export const MetricAverages = z.strictObject({
  weightKg: z.number().nullable(),
  bmi: z.number().nullable(),
  bodyFatPercentage: z.number().nullable(),
  bodyFatKg: z.number().nullable(),
  musclePercentage: z.number().nullable(),
  muscleKg: z.number().nullable(),
  restingMetabolismKcal: z.number().nullable(),
  waistCm: z.number().nullable(),
  sleepHours: z.number().nullable(),
  disposition: z.number().nullable(),
  energy: z.number().nullable(),
  alcohol: z.number().nullable(),
})
export type MetricAverages = z.infer<typeof MetricAverages>

export const WeeklyAverages = MetricAverages.extend({
  jointPain: JointPainAverages,
})
export type WeeklyAverages = z.infer<typeof WeeklyAverages>

/** Days of the week with an occurrence of each event metric (ADR 0073); a joint without pain in the week is absent. */
export const WeekEventDays = z.strictObject({
  alcohol: z.number(),
  jointPain: z.partialRecord(
    JointKey,
    z.strictObject({ days: z.number(), highestLevel: z.number() }),
  ),
  offProtocol: z.number(),
  sick: z.number(),
})
export type WeekEventDays = z.infer<typeof WeekEventDays>

export const WeekSummary = z.strictObject({
  weekStartDate: z.string(),
  weekEndDate: z.string(),
  measurementCount: z.number(),
  recordedDates: z.array(z.string()),
  isCurrentWeek: z.boolean(),
  isPartialWeek: z.boolean(),
  averages: WeeklyAverages,
  eventDays: WeekEventDays,
})
export type WeekSummary = z.infer<typeof WeekSummary>

export const WeeklyDashboard = z.strictObject({
  current: WeekSummary,
  previous: WeekSummary,
})
export type WeeklyDashboard = z.infer<typeof WeeklyDashboard>
