/** 13 full weeks are 91 days, so the default history covers 90 days whatever the weekday. */
export const DEFAULT_PREVIOUS_WEEKS = 13

export type SeedOptions = {
  today: Date
  previousWeeks: number
}

export function parseSeedOptions(args: string[]): SeedOptions {
  const options: SeedOptions = {
    today: startOfLocalDay(new Date()),
    previousWeeks: DEFAULT_PREVIOUS_WEEKS,
  }

  for (let index = 0; index < args.length; index += 2) {
    const [flag, value] = [args[index], args[index + 1]]

    if (flag === "--today" && value !== undefined) {
      options.today = parseIsoDate(value)
    } else if (flag === "--weeks" && value !== undefined) {
      options.previousWeeks = parseWeeks(value)
    } else {
      throw new Error(
        "Only `--today YYYY-MM-DD` and `--weeks N` are supported.",
      )
    }
  }

  return options
}

function parseWeeks(value: string): number {
  const weeks = Number(value)

  if (!Number.isInteger(weeks) || weeks < 1) {
    throw new Error(`Invalid weeks "${value}". Expected a positive integer.`)
  }

  return weeks
}

export function parseIsoDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`Invalid date "${value}". Expected YYYY-MM-DD.`)
  }

  const [year, month, day] = value.split("-").map(Number)
  return startOfLocalDay(new Date(year, month - 1, day))
}

export function startOfMondayWeek(date: Date): Date {
  const day = date.getDay()
  const daysSinceMonday = day === 0 ? 6 : day - 1
  return addDays(startOfLocalDay(date), -daysSinceMonday)
}

export function addDays(date: Date, days: number): Date {
  const nextDate = new Date(date)
  nextDate.setDate(nextDate.getDate() + days)
  return nextDate
}

export function differenceInDays(laterDate: Date, earlierDate: Date): number {
  const millisecondsPerDay = 24 * 60 * 60 * 1000
  return Math.round(
    (startOfLocalDay(laterDate).getTime() -
      startOfLocalDay(earlierDate).getTime()) /
      millisecondsPerDay,
  )
}

export function toIsoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}
