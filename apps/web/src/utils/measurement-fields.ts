import {
  DEFAULT_MEASUREMENT_FIELDS,
  normalizeMeasurementFields,
} from "../../../../domain/measurement-fields"
import { jointOfMetricKey } from "../../../../domain/joints"
import type {
  OptionalMeasurementField,
  SessionUser,
} from "../../../../types/auth"
import type { Measurement } from "../../../../types/measurements"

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
  if (enabled.includes(field)) {
    return true
  }

  return field === "jointPain"
    ? Object.keys(stored?.jointPain ?? {}).length > 0
    : (stored?.[field] ?? null) !== null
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

/** Whether a screen with a metric of this key shows it: weight always, the rest when enabled (a joint's metric follows the joint pain field) (no stored-value exception outside Registro). */
export function isMetricShown(
  enabled: readonly OptionalMeasurementField[],
  key: string,
): boolean {
  return (
    key === "weightKg" ||
    (enabled as readonly string[]).includes(
      jointOfMetricKey(key) === null ? key : "jointPain",
    )
  )
}

/** The metrics a screen lists for the account, keeping their order. */
export function filterShownMetrics<T extends { key: string }>(
  metrics: readonly T[],
  enabled: readonly OptionalMeasurementField[],
): T[] {
  return metrics.filter((metric) => isMetricShown(enabled, metric.key))
}
