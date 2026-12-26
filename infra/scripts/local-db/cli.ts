import { parseSeedOptions, type SeedOptions } from "./dates"
import { buildDefaultSeedMeasurements } from "./seed-data"
import { buildSeedSql } from "./seed-sql"
import {
  applyLocalMigrations,
  clearMeasurements,
  executeSql,
  getMeasurementCount,
} from "./wrangler"

type Command = "setup" | "seed" | "reset"

function main(): void {
  const [command, ...args] = process.argv.slice(2)

  if (!isCommand(command)) {
    printUsage()
    process.exit(1)
  }

  const options = parseSeedOptions(args)

  if (command === "setup") {
    applyLocalMigrations()

    const count = getMeasurementCount()
    if (count > 0) {
      console.log(
        `Local D1 already has ${count} measurement(s). Skipping seed.`,
      )
      return
    }

    seed(options)
    return
  }

  if (command === "reset") {
    applyLocalMigrations()
    clearMeasurements()
    seed(options)
    return
  }

  seed(options)
}

function seed({ today, previousWeeks }: SeedOptions): void {
  const measurements = buildDefaultSeedMeasurements(today, previousWeeks)
  executeSql(buildSeedSql(measurements))
  console.log(`Seeded ${measurements.length} local mocked measurement(s).`)
}

function isCommand(value: string | undefined): value is Command {
  return value === "setup" || value === "seed" || value === "reset"
}

function printUsage(): void {
  console.log(`Usage:
  npm run db:setup
  npm run db:seed -- --today YYYY-MM-DD --weeks N
  npm run db:reset -- --today YYYY-MM-DD --weeks N

Options:
  --today YYYY-MM-DD  Override today's date for deterministic local data.
  --weeks N           Full weeks of history before the current week (default 13, at least 90 days).`)
}

main()
