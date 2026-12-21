import type { WaterContainer } from "@contracts/water"
import { sortByCapacity } from "@/lib/water-containers"
import { waterPace, type WaterPace } from "@domain/water"

export type WaterCard = {
  defaultContainer: WaterContainer | undefined
  /** Today's total as a share of the target, 0 to 1. */
  fillRatio: number
  /** The expected amount now as a share of the target, 0 to 1. */
  expectedRatio: number
  /** The expected amount now, rounded to whole ml. */
  idealMl: number
  /** Every container but the default, by capacity. */
  otherContainers: WaterContainer[]
  pace: WaterPace
}

function ratio(ml: number, targetMl: number) {
  return targetMl > 0 ? Math.min(Math.max(ml / targetMl, 0), 1) : 0
}

/** What the Home water card shows: the containers, the glass levels and the pace, computed on the device (ADR 0064). */
export function buildWaterCard(input: {
  containers: WaterContainer[]
  nowMinutes: number
  startTime: string
  stopTime: string
  targetMl: number
  totalMl: number
}): WaterCard {
  const defaultContainer = input.containers.find(
    (container) => container.isDefault,
  )
  const pace = waterPace({
    defaultContainerMl: defaultContainer?.capacityMl ?? 1,
    nowMinutes: input.nowMinutes,
    startTime: input.startTime,
    stopTime: input.stopTime,
    targetMl: input.targetMl,
    totalMl: input.totalMl,
  })

  return {
    defaultContainer,
    expectedRatio: ratio(pace.expectedMl, input.targetMl),
    fillRatio: ratio(input.totalMl, input.targetMl),
    idealMl: Math.round(pace.expectedMl),
    otherContainers: sortByCapacity(
      input.containers.filter((container) => !container.isDefault),
    ),
    pace,
  }
}
