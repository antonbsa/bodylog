export function roundToTwoDecimals(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/** Mean of the values present, rounded to 2 decimals; null when there are none. */
export function average(values: readonly number[]): number | null {
  if (values.length === 0) {
    return null
  }

  return roundToTwoDecimals(
    values.reduce((total, value) => total + value, 0) / values.length,
  )
}
