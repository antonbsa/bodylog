import type { Language } from "@contracts/auth"
import type { JointKey } from "@contracts/measurements"
import { addDays } from "@domain/date"
import { occurrenceLevel, type EventMetricKey } from "@domain/event-metrics"
import { JOINT_KEYS, JOINT_PAIN_LIMIT } from "@domain/joints"
import { translatorFor, type MessageKey } from "@domain/messages"
import {
  ALL_JOINTS,
  type EventMetric,
  type EventSeriesKey,
} from "@/lib/event-bars"
import type { MarkedTrendPoint } from "@/lib/outbox-overlay"

export type JointChoice = JointKey | typeof ALL_JOINTS

const ALCOHOL_KEYS = [
  "entry.alcohol.none",
  "entry.alcohol.low",
  "entry.alcohol.moderate",
  "entry.alcohol.high",
] as const satisfies readonly MessageKey[]

function pointsOfWeek(points: MarkedTrendPoint[], weekStartDate: string) {
  const weekEndDate = addDays(weekStartDate, 6)

  return points.filter(
    ({ date }) => date >= weekStartDate && date <= weekEndDate,
  )
}

/** The name in a collapsed row, short enough to share its line with nothing cut off. */
export function getEventRowLabel(
  language: Language,
  { key, label }: EventMetric,
): string {
  const t = translatorFor(language)

  return key === "offProtocol" || key === "sick"
    ? t(`home.tracks.short.${key}`)
    : label(t)
}

/** Days with an occurrence in a week, counted from the same records as the bars, so changes waiting to sync are in both. */
export function getWeekOccurrences(
  points: MarkedTrendPoint[],
  key: EventSeriesKey,
  weekStartDate: string,
): { days: number; highestLevel: number | null } {
  const levels = pointsOfWeek(points, weekStartDate)
    .map((point) => occurrenceLevel(point, key))
    .filter((level) => level !== null)

  return {
    days: levels.length,
    highestLevel: levels.length > 0 ? Math.max(...levels) : null,
  }
}

/** The joints with pain in a week, in catalog order. */
export function getWeekJoints(
  points: MarkedTrendPoint[],
  weekStartDate: string,
): JointKey[] {
  const week = pointsOfWeek(points, weekStartDate)

  return JOINT_KEYS.filter((joint) =>
    week.some(({ jointPain }) => jointPain[joint] !== undefined),
  )
}

/** What happened on a day for an event metric, in words; joints come strongest first, and past `maxJoints` they are counted. */
export function getEventReadout(
  language: Language,
  point: MarkedTrendPoint,
  key: EventMetricKey,
  joint: JointChoice = ALL_JOINTS,
  maxJoints = Infinity,
): string {
  const t = translatorFor(language)

  switch (key) {
    case "alcohol":
      return t(
        point.alcohol === null
          ? "home.tracks.notRecorded"
          : ALCOHOL_KEYS[point.alcohol],
      )
    case "offProtocol":
    case "sick":
      return t(point[key] ? "home.tracks.flag.on" : "home.tracks.flag.off")
    case "jointPain": {
      const pains = JOINT_KEYS.flatMap((item) => {
        const level = point.jointPain[item]

        return level === undefined || (joint !== ALL_JOINTS && item !== joint)
          ? []
          : [{ joint: item, level }]
      }).sort((a, b) => b.level - a.level)

      if (pains.length === 0) {
        return t("home.tracks.noPain")
      }

      const named = pains
        .slice(0, maxJoints)
        .map(
          (pain) =>
            `${t(`joint.${pain.joint}`)} ${pain.level}/${JOINT_PAIN_LIMIT.max}`,
        )

      return pains.length > named.length
        ? `${named.join(", ")} +${pains.length - named.length}`
        : named.join(", ")
    }
  }
}
