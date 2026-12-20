import { describe, expect, it } from "vitest"

import {
  EMPTY_DRAFT,
  blurField,
  editDigits,
  isDraftDirty,
  setFields,
  stepSleep,
  submitDraft,
  syncDraft,
  visibleErrors,
  type EntryDraft,
  type EntryRecord,
} from "../../apps/web/src/routes/registration/lib/entry-draft"
import { METRIC_UNITS } from "../../apps/web/src/lib/units"
import type { Measurement } from "../../contracts/measurements"

const stored: Measurement = {
  alcohol: null,
  bodyFatPercentage: null,
  createdAt: "2026-06-09T12:00:00.000Z",
  date: "2026-06-10",
  disposition: null,
  energy: null,
  id: "stored",
  jointPain: {},
  musclePercentage: null,
  notes: null,
  offProtocol: null,
  restingMetabolismKcal: null,
  sick: null,
  sleepHours: null,
  updatedAt: "2026-06-09T12:00:00.000Z",
  waistCm: null,
  weightKg: 80,
}
const record = (
  date: string,
  measurement: Measurement | null,
): EntryRecord => ({
  date,
  measurement: measurement && { ...measurement, date },
})
const units = METRIC_UNITS

function typed(draft: EntryDraft, digits: string): EntryDraft {
  return editDigits(draft, "weightKg", digits).draft
}

describe("syncing the draft with the loaded record", () => {
  it("shows the stored values once the record loads", () => {
    const draft = syncDraft(EMPTY_DRAFT, record("2026-06-10", stored), units)

    expect(draft.form.digits.weightKg).toBe("800")
    expect(isDraftDirty(draft, units)).toBe(false)
  })

  it("keeps the same instance while nothing arrived", () => {
    expect(syncDraft(EMPTY_DRAFT, null, units)).toBe(EMPTY_DRAFT)
  })

  it("keeps edits in progress when the same date refetches", () => {
    const first = record("2026-06-10", stored)
    const edited = typed(syncDraft(EMPTY_DRAFT, first, units), "850")
    const refetched = record("2026-06-10", { ...stored, weightKg: 81 })
    const next = syncDraft(edited, refetched, units)

    expect(next.form.digits.weightKg).toBe("850")
    expect(next.base).toBe(refetched)
  })

  it("resets a pristine form when the same date refetches", () => {
    const pristine = syncDraft(EMPTY_DRAFT, record("2026-06-10", stored), units)
    const next = syncDraft(
      pristine,
      record("2026-06-10", { ...stored, weightKg: 81 }),
      units,
    )

    expect(next.form.digits.weightKg).toBe("810")
  })

  it("drops edits and error state when another date arrives", () => {
    const edited = blurField(
      typed(syncDraft(EMPTY_DRAFT, record("2026-06-10", stored), units), "850"),
      "weightKg",
    )
    const next = syncDraft(edited, record("2026-06-09", null), units)

    expect(next.form.digits.weightKg).toBe("")
    expect(next.touched).toEqual({})
    expect(next.changed).toEqual({})
  })
})

describe("showing errors", () => {
  const empty = syncDraft(EMPTY_DRAFT, record("2026-06-10", null), units)

  it("shows nothing for a field the user never changed", () => {
    expect(visibleErrors(blurField(empty, "weightKg"), units)).toEqual({})
  })

  it("shows a changed field's error after it is left, and keeps it live", () => {
    const left = blurField(typed(empty, "1"), "weightKg")

    expect(visibleErrors(left, units).weightKg).toMatchObject({ code: "range" })
    expect(visibleErrors(typed(left, "725"), units)).toEqual({})
  })

  it("shows every error after a submit", () => {
    const result = submitDraft(empty, units)

    expect(result.kind).toBe("invalid")
    expect(visibleErrors(result.draft, units).weightKg).toEqual({
      code: "weightRequired",
    })
  })
})

describe("typing", () => {
  const empty = syncDraft(EMPTY_DRAFT, record("2026-06-10", null), units)

  it("asks to focus the next field when the first edit fills the cap", () => {
    expect(editDigits(empty, "weightKg", "8000").focus).toBe(
      "bodyFatPercentage",
    )
  })

  it("does not advance after the field was touched", () => {
    const touched = blurField(typed(empty, "1"), "weightKg")

    expect(editDigits(touched, "weightKg", "8000").focus).toBeNull()
  })

  it("shows a stepped sleep field's error right away", () => {
    const stepped = stepSleep(empty, 1, null)

    expect(stepped.form.digits.sleepHours).toBe("70")
    expect(stepped.touched.sleepHours).toBe(true)
  })

  it("sets the other fields without touching the digits", () => {
    const next = setFields(empty, { energy: 4, notes: "ok" })

    expect(next.form).toMatchObject({ energy: 4, notes: "ok" })
    expect(isDraftDirty(next, units)).toBe(true)
  })
})

describe("submitting", () => {
  it("points at the first invalid field in screen order", () => {
    const draft = editDigits(
      typed(syncDraft(EMPTY_DRAFT, record("2026-06-10", null), units), "800"),
      "waistCm",
      "99999",
    ).draft
    const result = submitDraft(draft, units)

    expect(result).toMatchObject({ firstInvalid: "waistCm", kind: "invalid" })
  })

  it("returns the body to save, keeping an untouched stored value as stored", () => {
    const imperial = { length: "in", weight: "lb" } as const
    const loaded = syncDraft(
      EMPTY_DRAFT,
      record("2026-06-10", { ...stored, weightKg: 80 }),
      imperial,
    )
    const result = submitDraft(setFields(loaded, { notes: "x" }), imperial)

    expect(result).toMatchObject({
      input: { notes: "x", weightKg: 80 },
      kind: "valid",
    })
  })
})
