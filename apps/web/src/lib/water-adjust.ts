import { WATER_LOG_MAX_ML, WATER_LOG_MIN_ML } from "@domain/water"
import { parseMlDigits } from "@/lib/water-amount"

export type WaterAdjustMode = "add" | "remove"

export type WaterAdjustResult =
  | { amountMl: number }
  | { error: "range" }
  | { error: "exceedsTotal"; maxMl: number }

/** The signed log amount for the adjust dialog: negative when removing, which can't take the day's total below zero. */
export function resolveWaterAdjust(input: {
  digits: string
  mode: WaterAdjustMode
  totalMl: number
}): WaterAdjustResult {
  const amount = parseMlDigits(input.digits, WATER_LOG_MIN_ML, WATER_LOG_MAX_ML)

  if (amount === null) {
    return { error: "range" }
  }

  if (input.mode === "add") {
    return { amountMl: amount }
  }

  return amount > input.totalMl
    ? { error: "exceedsTotal", maxMl: Math.max(input.totalMl, 0) }
    : { amountMl: -amount }
}
