import type { JointPain } from "../contracts/measurements"
import {
  isJointMetricKey,
  jointOfMetricKey,
  type JointMetricKey,
} from "./joints"

/** Metrics read by how many days they happened, not by their average (ADR 0073), in the order screens list them. */
export const EVENT_METRIC_KEYS = [
  "alcohol",
  "jointPain",
  "offProtocol",
  "sick",
] as const
export type EventMetricKey = (typeof EVENT_METRIC_KEYS)[number]

export function isEventMetricKey(key: string): key is EventMetricKey {
  return (EVENT_METRIC_KEYS as readonly string[]).includes(key)
}

type EventRecord = {
  alcohol: number | null
  jointPain: JointPain
  offProtocol: true | null
  sick: true | null
}

/**
 * The level of the metric's occurrence in a record, or null when it didn't occur: alcohol above none, a joint's pain, or the day's highest pain for `jointPain`.
 * A flag has no level of its own and counts as 1.
 */
export function occurrenceLevel(
  record: EventRecord,
  key: EventMetricKey | JointMetricKey,
): number | null {
  if (isJointMetricKey(key)) {
    return record.jointPain[jointOfMetricKey(key)] ?? null
  }

  switch (key) {
    case "alcohol":
      return record.alcohol || null
    case "jointPain":
      return Math.max(0, ...Object.values(record.jointPain)) || null
    case "offProtocol":
    case "sick":
      return record[key] ? 1 : null
  }
}
