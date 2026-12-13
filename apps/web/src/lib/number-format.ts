import type { Language } from "@contracts/auth"
import { INTL_LOCALES } from "@/lib/language"

const formatters = new Map<string, Intl.NumberFormat>()

function numberFormatter(
  language: Language,
  minimumFractionDigits: number,
  maximumFractionDigits: number,
): Intl.NumberFormat {
  const cacheKey = `${language}:${minimumFractionDigits}:${maximumFractionDigits}`
  let formatter = formatters.get(cacheKey)

  if (!formatter) {
    formatter = new Intl.NumberFormat(INTL_LOCALES[language], {
      maximumFractionDigits,
      minimumFractionDigits,
    })
    formatters.set(cacheKey, formatter)
  }

  return formatter
}

/** The decimal separator of the language's numbers: "." for `en`, "," for `pt-BR` and `es`. */
export function getDecimalSeparator(language: Language): string {
  return (
    numberFormatter(language, 1, 1)
      .formatToParts(1.1)
      .find((part) => part.type === "decimal")?.value ?? "."
  )
}

export function formatDisplayNumber(language: Language, value: number): string {
  return numberFormatter(language, 0, 1).format(value)
}

export function formatPreciseDisplayNumber(
  language: Language,
  value: number,
): string {
  return numberFormatter(language, 0, 2).format(value)
}

export function formatOptionalPreciseDisplayNumber(
  language: Language,
  value: number | null,
): string {
  return value === null ? "-" : formatPreciseDisplayNumber(language, value)
}

/** A number as typed in a field: the language's decimal separator and no grouping. */
export function formatInputNumber(
  language: Language,
  value: number | null,
): string {
  return value === null
    ? ""
    : String(value).replace(".", getDecimalSeparator(language))
}

/** The number typed in the language's own notation; anything else (including the other language's separator) is undefined. */
export function parseDecimalInput(
  language: Language,
  value: string,
): number | undefined {
  const normalizedValue = value
    .trim()
    .replace(getDecimalSeparator(language), ".")

  if (normalizedValue === "") {
    return undefined
  }

  const parsedValue = Number(normalizedValue)

  return Number.isFinite(parsedValue) ? parsedValue : undefined
}

export function formatOneDecimal(language: Language, value: number): string {
  return formatFixed(language, value, 1)
}

/** Number with exactly `decimals` fraction digits. */
export function formatFixed(
  language: Language,
  value: number,
  decimals: number,
): string {
  return numberFormatter(language, decimals, decimals).format(value)
}
