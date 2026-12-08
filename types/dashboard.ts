import type { JointKey } from "./measurements"

/** Average level of each joint with a recorded level in the week; a joint without one is absent. */
export type JointPainAverages = Partial<Record<JointKey, number>>

export type MetricAverages = {
  weightKg: number | null
  bmi: number | null
  bodyFatPercentage: number | null
  bodyFatKg: number | null
  musclePercentage: number | null
  muscleKg: number | null
  restingMetabolismKcal: number | null
  waistCm: number | null
  sleepHours: number | null
  disposition: number | null
  energy: number | null
  alcohol: number | null
}

export type WeeklyAverages = MetricAverages & { jointPain: JointPainAverages }

export type WeekSummary = {
  weekStartDate: string
  weekEndDate: string
  measurementCount: number
  recordedDates: string[]
  isCurrentWeek: boolean
  isPartialWeek: boolean
  averages: WeeklyAverages
}

export type WeeklyDashboard = {
  current: WeekSummary
  previous: WeekSummary
}
