import type { Language } from "@contracts/auth"
import { HEIGHT_CM_LIMIT, isWithinHeightLimit } from "@domain/measurement"
import {
  cmToFeetInches,
  feetInchesToCm,
  heightLimitFeetInches,
  type FeetInches,
  type LengthUnit,
} from "@domain/units"
import type { Translate } from "@domain/messages"
import type { NumericFieldInput } from "@/lib/numeric-field"
import { formatDisplayNumber } from "@/lib/number-format"

export const HEIGHT_FIELD: NumericFieldInput = {
  decimals: 0,
  label: "settings.height.label",
  maxDigits: 3,
  unit: "cm",
}

/** The feet field of the imperial height; the inches field takes two digits. */
export const FEET_FIELD = { decimals: 0, maxDigits: 1 } as const
export const INCHES_FIELD = { decimals: 0, maxDigits: 2 } as const

/** What the height dialog holds as typed: cm in `primary`, or feet in `primary` and inches in `secondary`. */
export type HeightDigits = { primary: string; secondary: string }

/** The dialog's digits for the stored height in the account's length unit. */
export function heightToDigits(
  heightCm: number | null,
  unit: LengthUnit,
): HeightDigits {
  if (heightCm === null) {
    return { primary: "", secondary: "" }
  }

  if (unit === "cm") {
    return { primary: String(heightCm), secondary: "" }
  }

  const { feet, inches } = cmToFeetInches(heightCm)

  return { primary: String(feet), secondary: String(inches) }
}

/** The height in whole cm the digits stand for, or null while the primary field is empty; empty inches count as 0. */
export function heightFromDigits(
  digits: HeightDigits,
  unit: LengthUnit,
): number | null {
  if (digits.primary === "") {
    return null
  }

  return unit === "cm"
    ? Number(digits.primary)
    : feetInchesToCm(Number(digits.primary), Number(digits.secondary || "0"))
}

/** The cm to save: the stored height when the digits still show it, since neighboring cm can share one feet and inches pair. */
export function heightToSave(
  digits: HeightDigits,
  unit: LengthUnit,
  storedCm: number | null,
): number | null {
  const shown = heightToDigits(storedCm, unit)

  return digits.primary === shown.primary &&
    digits.secondary === shown.secondary
    ? storedCm
    : heightFromDigits(digits, unit)
}

function formatFeetInches({ feet, inches }: FeetInches): string {
  return `${feet}′ ${inches}″`
}

/** The error under the height field, or "" when the digits are a height the API accepts. */
export function validateHeightDigits(
  digits: HeightDigits,
  unit: LengthUnit,
  t: Translate,
): string {
  const heightCm = heightFromDigits(digits, unit)

  if (heightCm === null) {
    return t("settings.height.required")
  }

  if (unit === "cm") {
    return isWithinHeightLimit(heightCm)
      ? ""
      : t("settings.height.range", {
          max: HEIGHT_CM_LIMIT.max,
          min: HEIGHT_CM_LIMIT.min,
        })
  }

  const { max, min } = heightLimitFeetInches()

  // Inches past 11 would read back as another feet and inches pair.
  return Number(digits.secondary || "0") < 12 && isWithinHeightLimit(heightCm)
    ? ""
    : t("settings.height.rangeImperial", {
        max: formatFeetInches(max),
        min: formatFeetInches(min),
      })
}

export function formatHeight(
  language: Language,
  heightCm: number | null,
  t: Translate,
  unit: LengthUnit,
): string {
  if (heightCm === null) {
    return t("settings.height.notSet")
  }

  return unit === "cm"
    ? `${formatDisplayNumber(language, heightCm)} cm`
    : formatFeetInches(cmToFeetInches(heightCm))
}
