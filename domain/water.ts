import type { Language } from "./language"
import { isReminderTime } from "./reminder"

export const WATER_CONTAINER_MIN_ML = 10
export const WATER_CONTAINER_MAX_ML = 3000
export const WATER_CONTAINER_NAME_MAX_LENGTH = 30
export const WATER_CONTAINERS_MAX = 6
export const WATER_LOG_MIN_ML = 10
export const WATER_LOG_MAX_ML = 3000
export const WATER_TARGET_MIN_ML = 500
export const WATER_TARGET_MAX_ML = 10000
/** How far back a log's `loggedAt` may be: what an offline device can hold before syncing. */
export const WATER_LOG_MAX_AGE_DAYS = 7
/** How far ahead a log's `loggedAt` may be, for clock drift between device and server. */
export const WATER_LOG_MAX_AHEAD_MINUTES = 5

export const DEFAULT_WATER_STOP_TIME = "21:00"
export const DEFAULT_WATER_CONTAINER_ML = 500
const NO_WEIGHT_WATER_TARGET_ML = 2500
const WATER_ML_PER_KG = 35
const CHECK_GAP_MINUTES = 120
/** How often the job looks for due water checks: often enough for a reminder, and a fraction of the reads of a minutely one. */
export const WATER_CHECK_INTERVAL_MINUTES = 15

/** The name of the container created when Water is first turned on, in the account's language. */
export const DEFAULT_WATER_CONTAINER_NAMES: Record<Language, string> = {
  en: "Bottle",
  "pt-BR": "Garrafa",
  es: "Botella",
}

/** The target Settings suggests: a common rule of thumb (35 ml/kg), rounded to 100 ml; 2,500 ml with no weight. */
export function suggestedWaterTargetMl(weightKg: number | null): number {
  if (weightKg === null) {
    return NO_WEIGHT_WATER_TARGET_ML
  }

  return Math.round((weightKg * WATER_ML_PER_KG) / 100) * 100
}

/** Whether a Water window starting at `startTime` (the reminder time) ends strictly later at `stopTime`; a window across midnight is not supported. */
export function isValidWaterWindow(startTime: string, stopTime: string) {
  return isReminderTime(stopTime) && stopTime > startTime
}

/** The minute of the day of an `HH:MM` time. */
export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number)

  return hours * 60 + minutes
}

type WaterWindow = {
  startTime: string
  stopTime: string
  targetMl: number
}

/**
 * Whether a water check fell within the last `WATER_CHECK_INTERVAL_MINUTES`, assuming the user logs a container only when it is finished.
 * The first check is when the next default container should be finished, or 2 h before the window end when that much or less is missing; it repeats every 2 h, and never falls within 2 h of the last log or the window start.
 */
export function isWaterCheckDue(
  input: WaterWindow & {
    defaultContainerMl: number
    /** The local minute of today's latest log, or null with none. */
    lastLogMinutes: number | null
    nowMinutes: number
    totalMl: number
  },
): boolean {
  const { defaultContainerMl, nowMinutes, targetMl, totalMl } = input
  const start = toMinutes(input.startTime)
  const stop = toMinutes(input.stopTime)

  if (nowMinutes >= stop || totalMl >= targetMl) {
    return false
  }

  const nextTotalMl = totalMl + defaultContainerMl
  const nextFinished =
    nextTotalMl >= targetMl
      ? stop - CHECK_GAP_MINUTES
      : start + Math.ceil((nextTotalMl * (stop - start)) / targetMl)
  const lastActivity = Math.max(start, input.lastLogMinutes ?? start)
  const sinceFirst =
    nowMinutes - Math.max(nextFinished, lastActivity + CHECK_GAP_MINUTES)

  return (
    sinceFirst >= 0 &&
    sinceFirst % CHECK_GAP_MINUTES < WATER_CHECK_INTERVAL_MINUTES
  )
}

export type WaterPaceState = "reached" | "on_pace" | "behind"

export type WaterPace = {
  state: WaterPaceState
  expectedMl: number
  shortfallMl: number
  /** The shortfall in default containers, to one decimal. */
  shortfallContainers: number
}

/** Expected water rises linearly from 0 at the window start to the target at its end. */
export function expectedWaterMl(window: WaterWindow, nowMinutes: number) {
  const start = toMinutes(window.startTime)
  const duration = toMinutes(window.stopTime) - start

  if (duration <= 0) {
    return window.targetMl
  }

  const elapsed = Math.min(Math.max(nowMinutes - start, 0), duration)

  return (window.targetMl * elapsed) / duration
}

export function waterPace(
  input: WaterWindow & {
    totalMl: number
    nowMinutes: number
    defaultContainerMl: number
  },
): WaterPace {
  const expectedMl = expectedWaterMl(input, input.nowMinutes)

  if (input.totalMl >= input.targetMl) {
    return {
      state: "reached",
      expectedMl,
      shortfallMl: 0,
      shortfallContainers: 0,
    }
  }

  if (input.totalMl >= expectedMl) {
    return {
      state: "on_pace",
      expectedMl,
      shortfallMl: 0,
      shortfallContainers: 0,
    }
  }

  const shortfallMl = Math.ceil(expectedMl - input.totalMl)

  return {
    state: "behind",
    expectedMl,
    shortfallMl,
    shortfallContainers:
      Math.round((shortfallMl / input.defaultContainerMl) * 10) / 10,
  }
}
