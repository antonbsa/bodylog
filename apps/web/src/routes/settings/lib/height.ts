import type { Language } from "@contracts/auth"
import { HEIGHT_CM_LIMIT, isWithinHeightLimit } from "@domain/measurement"
import type { Translate } from "@/lib/language"
import type { NumericFieldConfig } from "@/lib/measurement-form"
import { formatDisplayNumber } from "@/lib/number-format"

export const HEIGHT_FIELD: NumericFieldConfig = {
  decimals: 0,
  label: "settings.height.label",
  maxDigits: 3,
  unit: "cm",
}

/** The error under the height field, or "" when the digits are a height the API accepts. */
export function validateHeightDigits(digits: string, t: Translate): string {
  if (digits === "") {
    return t("settings.height.required")
  }

  return isWithinHeightLimit(Number(digits))
    ? ""
    : t("settings.height.range", {
        max: HEIGHT_CM_LIMIT.max,
        min: HEIGHT_CM_LIMIT.min,
      })
}

export function formatHeight(
  language: Language,
  heightCm: number | null,
  t: Translate,
): string {
  return heightCm === null
    ? t("settings.height.notSet")
    : `${formatDisplayNumber(language, heightCm)} cm`
}
