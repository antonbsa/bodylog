import {
  buildMeasurementInput,
  deriveFromForm,
  formFromMeasurement,
  isSameForm,
  nextFieldToFocus,
  stepSleepDigits,
  validateForm,
  EMPTY_FORM,
  NUMERIC_FIELD_ORDER,
  type FormErrors,
  type FormValues,
  type NumericFieldKey,
} from "@/lib/measurement-form"
import type { Units } from "@/lib/units"
import type {
  Measurement,
  MeasurementDerivedValues,
  MeasurementInput,
} from "@contracts/measurements"

/** What the screen loaded for the date being edited. */
export type EntryRecord = { date: string; measurement: Measurement | null }

/** The Entry form while it is edited: the values, which fields to show errors for, and the record it started from. */
export type EntryDraft = {
  /** The record the form was last reset to or kept over; null before the first load. */
  base: EntryRecord | null
  /** Fields the user changed, so leaving an untouched one shows nothing. */
  changed: Partial<Record<NumericFieldKey, true>>
  form: FormValues
  showAllErrors: boolean
  /** Fields whose error is shown; once shown it stays live while retyping. */
  touched: Partial<Record<NumericFieldKey, true>>
}

export const EMPTY_DRAFT: EntryDraft = {
  base: null,
  changed: {},
  form: EMPTY_FORM,
  showAllErrors: false,
  touched: {},
}

function fresh(record: EntryRecord | null, units: Units): EntryDraft {
  return {
    ...EMPTY_DRAFT,
    base: record,
    form: formFromMeasurement(record?.measurement ?? null, units),
  }
}

/** Whether the form differs from the record it started from. */
export function isDraftDirty(draft: EntryDraft, units: Units): boolean {
  return (
    draft.base !== null &&
    !isSameForm(draft.form, formFromMeasurement(draft.base.measurement, units))
  )
}

/** The draft after `record` arrives: another date or a pristine form resets, a same-date refetch keeps edits. */
export function syncDraft(
  draft: EntryDraft,
  record: EntryRecord | null,
  units: Units,
): EntryDraft {
  if (record === draft.base) {
    return draft
  }

  const isSameDate =
    record !== null && draft.base !== null && record.date === draft.base.date

  return isSameDate && isDraftDirty(draft, units)
    ? { ...draft, base: record }
    : fresh(record, units)
}

/** Applies typed digits; `focus` is the next field, moved to inside the input event so the iOS keyboard stays open. */
export function editDigits(
  draft: EntryDraft,
  key: NumericFieldKey,
  digits: string,
  isShown?: (field: NumericFieldKey) => boolean,
): { draft: EntryDraft; focus: NumericFieldKey | null } {
  return {
    draft: {
      ...draft,
      changed: { ...draft.changed, [key]: true },
      form: { ...draft.form, digits: { ...draft.form.digits, [key]: digits } },
    },
    focus: nextFieldToFocus(
      key,
      draft.form.digits[key],
      digits,
      !draft.touched[key],
      isShown,
    ),
  }
}

/** A stepper tap on sleep; it shows the field's error right away. */
export function stepSleep(
  draft: EntryDraft,
  direction: 1 | -1,
  previousHours: number | null,
): EntryDraft {
  const { draft: next } = editDigits(
    draft,
    "sleepHours",
    stepSleepDigits(draft.form.digits.sleepHours, direction, previousHours),
  )

  return { ...next, touched: { ...next.touched, sleepHours: true } }
}

/** Leaving a field shows its error only once the user changed it. */
export function blurField(draft: EntryDraft, key: NumericFieldKey): EntryDraft {
  return draft.changed[key]
    ? { ...draft, touched: { ...draft.touched, [key]: true } }
    : draft
}

/** Sets the fields that aren't typed digits: scales, flags, joints and notes. */
export function setFields(
  draft: EntryDraft,
  patch: Partial<Omit<FormValues, "digits">>,
): EntryDraft {
  return { ...draft, form: { ...draft.form, ...patch } }
}

/** The errors to show: a field's once touched, every field's after a submit. */
export function visibleErrors(draft: EntryDraft, units: Units): FormErrors {
  const errors = validateForm(draft.form, units)

  return draft.showAllErrors
    ? errors
    : Object.fromEntries(
        Object.entries(errors).filter(
          ([key]) => draft.touched[key as NumericFieldKey],
        ),
      )
}

/** The values derived from the form, shown only while editing a stored record. */
export function derivedFromDraft(
  draft: EntryDraft,
  heightCm: number | null,
  units: Units,
): MeasurementDerivedValues | null {
  return draft.base?.measurement
    ? deriveFromForm(draft.form, heightCm, units)
    : null
}

export type SubmitResult =
  | { draft: EntryDraft; firstInvalid: NumericFieldKey; kind: "invalid" }
  | { draft: EntryDraft; input: MeasurementInput; kind: "valid" }

/** Shows every error, and returns the body to save when there is none. */
export function submitDraft(draft: EntryDraft, units: Units): SubmitResult {
  const shown = { ...draft, showAllErrors: true }
  const errors = validateForm(draft.form, units)
  const firstInvalid = NUMERIC_FIELD_ORDER.find((key) => errors[key])
  const input = buildMeasurementInput(
    draft.form,
    units,
    draft.base?.measurement ?? null,
  )

  // No body means no weight, which is itself an error, so the "weightKg" fallback only satisfies the types
  return firstInvalid || !input
    ? {
        draft: shown,
        firstInvalid: firstInvalid ?? "weightKg",
        kind: "invalid",
      }
    : { draft: shown, input, kind: "valid" }
}
