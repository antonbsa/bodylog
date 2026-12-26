import * as z from "zod"
import { JointPain } from "./measurements"

/** One recorded day for the Tendências chart; every metric but the date can be missing. */
export const TrendPoint = z.strictObject({
  bmi: z.number().nullable(),
  bodyFatPercentage: z.number().nullable(),
  date: z.string(),
  disposition: z.number().nullable(),
  energy: z.number().nullable(),
  alcohol: z.number().nullable(),
  /** Levels of the joints recorded that day. */
  jointPain: JointPain,
  musclePercentage: z.number().nullable(),
  /** True or null, never false, as in `Measurement`. */
  offProtocol: z.literal(true).nullable(),
  restingMetabolismKcal: z.number().nullable(),
  sick: z.literal(true).nullable(),
  sleepHours: z.number().nullable(),
  waistCm: z.number().nullable(),
  weightKg: z.number().nullable(),
})
export type TrendPoint = z.infer<typeof TrendPoint>

/** Response of `GET /api/trends`: every measurement, oldest first. */
export const TrendsResponse = z.strictObject({
  points: z.array(TrendPoint),
})
export type TrendsResponse = z.infer<typeof TrendsResponse>
