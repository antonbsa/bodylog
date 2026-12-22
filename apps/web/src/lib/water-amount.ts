/** The whole-ml number typed into an `MlField`, or null while it is empty or outside `min`..`max`. */
export function parseMlDigits(
  digits: string,
  min: number,
  max: number,
): number | null {
  const value = Number(digits)

  return digits !== "" && value >= min && value <= max ? value : null
}

/** The weight of the most recent record, or null with none; the Suggest button's input. */
export function latestWeightKg(
  records: ReadonlyArray<{ date: string; weightKg: number }>,
): number | null {
  let latest: { date: string; weightKg: number } | null = null

  for (const record of records) {
    if (!latest || record.date > latest.date) {
      latest = record
    }
  }

  return latest?.weightKg ?? null
}
