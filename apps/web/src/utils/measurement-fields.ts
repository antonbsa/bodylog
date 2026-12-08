import { JOINT_KEYS, normalizeTrackedJoints } from "../../../../domain/joints"
import {
  DEFAULT_MEASUREMENT_FIELDS,
  normalizeMeasurementFields,
} from "../../../../domain/measurement-fields"
import type {
  OptionalMeasurementField,
  SessionUser,
} from "../../../../types/auth"
import type { JointKey, Measurement } from "../../../../types/measurements"

/** The fields the account shows; the default set applies while the session user isn't loaded. */
export function enabledMeasurementFields(
  user: SessionUser | null | undefined,
): readonly OptionalMeasurementField[] {
  return user?.measurementFields ?? DEFAULT_MEASUREMENT_FIELDS
}

/** Whether a screen shows the field: it is enabled, or the stored record holds a value in it (Registro only passes `stored`). */
export function isFieldVisible(
  enabled: readonly OptionalMeasurementField[],
  field: OptionalMeasurementField,
  stored?: Measurement | null,
): boolean {
  return enabled.includes(field) || (stored?.[field] ?? null) !== null
}

/** The enabled list with the field switched on or off, in canonical order. */
export function toggleMeasurementField(
  enabled: readonly OptionalMeasurementField[],
  field: OptionalMeasurementField,
  on: boolean,
): OptionalMeasurementField[] {
  return normalizeMeasurementFields(
    on ? [...enabled, field] : enabled.filter((item) => item !== field),
  )
}

/** The tracked joints with the joint switched on or off, in catalog order. */
export function toggleTrackedJoint(
  tracked: readonly JointKey[],
  joint: JointKey,
  on: boolean,
): JointKey[] {
  return normalizeTrackedJoints(
    on ? [...tracked, joint] : tracked.filter((item) => item !== joint),
  )
}

/** The joints Registro shows a pain scale for, in catalog order: the tracked ones and those the stored record (not the form) holds a level for (ADR 0058). */
export function shownJoints(
  tracked: readonly JointKey[],
  stored?: Measurement | null,
): JointKey[] {
  return JOINT_KEYS.filter(
    (joint) =>
      tracked.includes(joint) || (stored?.jointPain[joint] ?? null) !== null,
  )
}

/** Whether a screen with a metric of this key shows it: weight always, the rest when enabled (no stored-value exception outside Registro). */
export function isMetricShown(
  enabled: readonly OptionalMeasurementField[],
  key: string,
): boolean {
  return key === "weightKg" || (enabled as readonly string[]).includes(key)
}

/** The metrics a screen lists for the account, keeping their order. */
export function filterShownMetrics<T extends { key: string }>(
  metrics: readonly T[],
  enabled: readonly OptionalMeasurementField[],
): T[] {
  return metrics.filter((metric) => isMetricShown(enabled, metric.key))
}
