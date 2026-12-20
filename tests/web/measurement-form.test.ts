import { describe, expect, it } from "vitest"

import {
  EMPTY_FORM,
  buildMeasurementInput,
  deriveFromForm,
  formFromMeasurement,
  isSameForm,
  nextFieldToFocus,
  stepSleepDigits,
  formErrorMessage,
  validateField,
  validateForm,
  pickedJoints,
  withJointPain,
  withJointPicked,
  type FormValues,
} from "../../apps/web/src/lib/measurement-form"
import { translate, type Translate } from "../../apps/web/src/lib/language"
import type { Measurement } from "../../contracts/measurements"

const t: Translate = (key, params) => translate("pt-BR", key, params)
const tEn: Translate = (key, params) => translate("en", key, params)

function message(
  key: Parameters<typeof validateField>[0],
  form: FormValues,
  translate: Translate = t,
): string {
  const error = validateField(key, form)

  return error ? formErrorMessage(error, translate) : ""
}

function formWith(digits: Partial<FormValues["digits"]>): FormValues {
  return { ...EMPTY_FORM, digits: { ...EMPTY_FORM.digits, ...digits } }
}

const storedMeasurement: Measurement = {
  bodyFatPercentage: 14.5,
  createdAt: "2026-06-09T12:00:00.000Z",
  date: "2026-06-10",
  disposition: 4,
  energy: null,
  alcohol: null,
  offProtocol: null,
  sick: null,
  jointPain: {},
  id: "stored",
  musclePercentage: 43.7,
  notes: "Slept well",
  restingMetabolismKcal: 1700,
  sleepHours: 7.5,
  updatedAt: "2026-06-09T12:00:00.000Z",
  waistCm: 80.5,
  weightKg: 72.9,
}

describe("measurement form validation", () => {
  it("requires only the weight", () => {
    expect(validateForm(EMPTY_FORM)).toEqual({
      weightKg: { code: "weightRequired" },
    })
    expect(message("weightKg", EMPTY_FORM)).toBe("Informe o peso.")
    expect(validateForm(formWith({ weightKg: "725" }))).toEqual({})
  })

  it("blocks values outside the hard limits with a message that names the range", () => {
    expect(message("weightKg", formWith({ weightKg: "199" }))).toBe(
      "Use um valor entre 20 e 300 kg.",
    )
    expect(message("weightKg", formWith({ weightKg: "3001" }))).toBe(
      "Use um valor entre 20 e 300 kg.",
    )
    expect(
      message("bodyFatPercentage", formWith({ bodyFatPercentage: "9" })),
    ).toBe("Use um valor entre 1 e 80 %.")
    expect(
      message("musclePercentage", formWith({ musclePercentage: "801" })),
    ).toBe("Use um valor entre 1 e 80 %.")
    expect(
      message(
        "restingMetabolismKcal",
        formWith({ restingMetabolismKcal: "499" }),
      ),
    ).toBe("Use um valor entre 500 e 5000 kcal.")
    expect(message("waistCm", formWith({ waistCm: "2999" }))).toBe(
      "Use um valor entre 30 e 250 cm.",
    )
    expect(message("sleepHours", formWith({ sleepHours: "241" }))).toBe(
      "Use um valor entre 0 e 24 h.",
    )
  })

  it("accepts the limits themselves and zero hours of sleep", () => {
    expect(message("weightKg", formWith({ weightKg: "200" }))).toBe("")
    expect(message("weightKg", formWith({ weightKg: "3000" }))).toBe("")
    expect(message("sleepHours", formWith({ sleepHours: "0" }))).toBe("")
    expect(message("sleepHours", formWith({ sleepHours: "240" }))).toBe("")
  })
})

describe("measurement form values", () => {
  it("round-trips a stored measurement into the form", () => {
    const form = formFromMeasurement(storedMeasurement)

    expect(form.digits).toEqual({
      bodyFatPercentage: "145",
      musclePercentage: "437",
      restingMetabolismKcal: "1700",
      sleepHours: "75",
      waistCm: "805",
      weightKg: "729",
    })
    expect(buildMeasurementInput(form)).toEqual({
      bodyFatPercentage: 14.5,
      disposition: 4,
      energy: null,
      alcohol: null,
      offProtocol: null,
      sick: null,
      jointPain: {},
      musclePercentage: 43.7,
      notes: "Slept well",
      restingMetabolismKcal: 1700,
      sleepHours: 7.5,
      waistCm: 80.5,
      weightKg: 72.9,
    })
  })

  it("sends null for fields the user emptied so stored values are cleared", () => {
    const form: FormValues = {
      ...formFromMeasurement(storedMeasurement),
      disposition: null,
      notes: "   ",
    }

    form.digits.waistCm = ""
    form.digits.sleepHours = ""

    expect(buildMeasurementInput(form)).toMatchObject({
      disposition: null,
      notes: null,
      sleepHours: null,
      waistCm: null,
    })
  })

  it("carries the body-state fields between a stored record and the PUT body", () => {
    const stored: Measurement = {
      ...storedMeasurement,
      alcohol: 0,
      energy: 2,
      offProtocol: true,
      sick: null,
    }
    const form = formFromMeasurement(stored)

    expect(form).toMatchObject({
      alcohol: 0,
      energy: 2,
      offProtocol: true,
      sick: null,
    })
    expect(buildMeasurementInput(form)).toMatchObject({
      alcohol: 0,
      energy: 2,
      offProtocol: true,
      sick: null,
    })
  })

  it("carries every stored joint into the PUT body", () => {
    const stored: Measurement = {
      ...storedMeasurement,
      jointPain: { kneeRight: 1, shoulderLeft: 3 },
    }
    const form = formFromMeasurement(stored)

    expect(pickedJoints(form.jointPain)).toEqual(["shoulderLeft", "kneeRight"])
    expect(buildMeasurementInput(form)?.jointPain).toEqual({
      kneeRight: 1,
      shoulderLeft: 3,
    })
    expect(
      buildMeasurementInput(formWith({ weightKg: "725" }))?.jointPain,
    ).toEqual({})
  })

  it("keeps a picked joint without a level out of the PUT body", () => {
    const form = formFromMeasurement({
      ...storedMeasurement,
      jointPain: { kneeRight: 2, neck: 1 },
    })
    const cleared = {
      ...form,
      jointPain: withJointPicked(
        withJointPain(form.jointPain, "kneeRight", null),
        "hipLeft",
        true,
      ),
    }

    expect(pickedJoints(cleared.jointPain)).toEqual([
      "neck",
      "hipLeft",
      "kneeRight",
    ])
    expect(buildMeasurementInput(cleared)?.jointPain).toEqual({ neck: 1 })
    expect(form.jointPain).toEqual({ kneeRight: 2, neck: 1 })
  })

  it("picks a joint without a level, keeps its level when picked again, and drops it when unpicked", () => {
    expect(withJointPicked({}, "neck", true)).toEqual({ neck: null })
    expect(withJointPicked({ neck: 4 }, "neck", true)).toEqual({ neck: 4 })
    expect(withJointPicked({ neck: 4 }, "neck", false)).toEqual({})
    expect(withJointPain({ neck: null }, "neck", 4)).toEqual({ neck: 4 })
  })

  it("sees a changed joint level as a change, and a picked joint without a level as none", () => {
    const base = formFromMeasurement({
      ...storedMeasurement,
      jointPain: { kneeRight: 2 },
    })

    expect(isSameForm(base, { ...base, jointPain: { kneeRight: 2 } })).toBe(
      true,
    )
    expect(
      isSameForm(base, { ...base, jointPain: { kneeRight: 2, neck: null } }),
    ).toBe(true)
    expect(isSameForm(base, { ...base, jointPain: { kneeRight: 3 } })).toBe(
      false,
    )
    expect(isSameForm(base, { ...base, jointPain: {} })).toBe(false)
  })

  it("sends null for a flag that was unchecked", () => {
    const form: FormValues = {
      ...formFromMeasurement({ ...storedMeasurement, sick: true }),
      sick: null,
    }

    expect(buildMeasurementInput(form)).toMatchObject({ sick: null })
  })

  it("starts with every body-state field unset", () => {
    expect(EMPTY_FORM).toMatchObject({
      alcohol: null,
      energy: null,
      offProtocol: null,
      sick: null,
    })
  })

  it("trims notes and refuses to build input without a weight", () => {
    expect(
      buildMeasurementInput({
        ...formWith({ weightKg: "725" }),
        notes: " ok ",
      }),
    ).toMatchObject({ notes: "ok", weightKg: 72.5 })
    expect(buildMeasurementInput(EMPTY_FORM)).toBeNull()
  })

  it("sees a changed body-state field as a change", () => {
    const base = formFromMeasurement(storedMeasurement)

    for (const change of [
      { alcohol: 1 },
      { energy: 3 },
      { offProtocol: true as const },
      { sick: true as const },
    ]) {
      expect(isSameForm(base, { ...base, ...change })).toBe(false)
    }
  })

  it("compares forms field by field", () => {
    const stored = formFromMeasurement(storedMeasurement)

    expect(isSameForm(stored, formFromMeasurement(storedMeasurement))).toBe(
      true,
    )
    expect(isSameForm(stored, { ...stored, notes: "changed" })).toBe(false)
    expect(isSameForm(stored, { ...stored, disposition: null })).toBe(false)
    expect(
      isSameForm(stored, {
        ...stored,
        digits: { ...stored.digits, weightKg: "730" },
      }),
    ).toBe(false)
  })
})

describe("derived values from the form", () => {
  it("computes BMI and masses from the typed weight and percentages", () => {
    expect(
      deriveFromForm(
        formWith({
          bodyFatPercentage: "200",
          musclePercentage: "400",
          weightKg: "720",
        }),
        180,
      ),
    ).toEqual({ bmi: 22.22, bodyFatKg: 14.4, muscleKg: 28.8 })
  })

  it("leaves masses empty when a percentage is missing or out of range", () => {
    expect(
      deriveFromForm(
        formWith({ bodyFatPercentage: "9", weightKg: "720" }),
        180,
      ),
    ).toEqual({ bmi: 22.22, bodyFatKg: null, muscleKg: null })
  })

  it("returns null while the weight is missing or out of range", () => {
    expect(deriveFromForm(EMPTY_FORM, 180)).toBeNull()
    expect(deriveFromForm(formWith({ weightKg: "100" }), 180)).toBeNull()
  })
})

describe("sleep stepper", () => {
  it("fills the previous value on the first tap, or 7 h when there is none", () => {
    expect(stepSleepDigits("", 1, 6.5)).toBe("65")
    expect(stepSleepDigits("", -1, 6.5)).toBe("65")
    expect(stepSleepDigits("", 1, null)).toBe("70")
  })

  it("steps by half an hour within 0 to 24 h", () => {
    expect(stepSleepDigits("70", 1, null)).toBe("75")
    expect(stepSleepDigits("70", -1, null)).toBe("65")
    expect(stepSleepDigits("240", 1, null)).toBe("240")
    expect(stepSleepDigits("0", -1, null)).toBe("0")
    expect(stepSleepDigits("5", -1, null)).toBe("0")
  })
})

describe("nextFieldToFocus", () => {
  it("moves to the next field when the first edit fills the cap", () => {
    expect(nextFieldToFocus("weightKg", "", "1024", true)).toBe(
      "bodyFatPercentage",
    )
    expect(nextFieldToFocus("bodyFatPercentage", "", "253", true)).toBe(
      "musclePercentage",
    )
    expect(nextFieldToFocus("musclePercentage", "", "401", true)).toBe(
      "restingMetabolismKcal",
    )
    expect(nextFieldToFocus("restingMetabolismKcal", "", "1700", true)).toBe(
      "waistCm",
    )
    expect(nextFieldToFocus("waistCm", "", "8455", true)).toBe("sleepHours")
  })

  it("stays put below the cap", () => {
    expect(nextFieldToFocus("weightKg", "", "753", true)).toBeNull()
    expect(nextFieldToFocus("bodyFatPercentage", "", "25", true)).toBeNull()
  })

  it("stays put when the digits did not change", () => {
    expect(nextFieldToFocus("weightKg", "1024", "1024", true)).toBeNull()
  })

  it("stays put after the first edit", () => {
    expect(nextFieldToFocus("weightKg", "", "1024", false)).toBeNull()
  })

  it("skips hidden fields and ends the chain at the last shown one", () => {
    const shown = (field: string) =>
      field === "weightKg" || field === "restingMetabolismKcal"

    expect(nextFieldToFocus("weightKg", "", "1024", true, shown)).toBe(
      "restingMetabolismKcal",
    )
    expect(
      nextFieldToFocus("restingMetabolismKcal", "", "1700", true, shown),
    ).toBeNull()
  })

  it("ends the chain at sleep", () => {
    expect(nextFieldToFocus("sleepHours", "", "750", true)).toBeNull()
  })
})

describe("validation messages in English", () => {
  it("names the missing weight and the limits", () => {
    expect(message("weightKg", EMPTY_FORM, tEn)).toBe("Enter your weight.")
    expect(message("weightKg", formWith({ weightKg: "199" }), tEn)).toBe(
      "Use a value between 20 and 300 kg.",
    )
  })
})
