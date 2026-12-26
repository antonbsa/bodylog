import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

import { OPTIONAL_MEASUREMENT_FIELDS } from "../../../domain/measurement-fields"
import { translate } from "../../../domain/messages"
import {
  DEFAULT_WATER_CONTAINER_ML,
  DEFAULT_WATER_STOP_TIME,
  suggestedWaterTargetMl,
} from "../../../domain/water"
import type { SeedMeasurement } from "./types"
import { seedIdPrefix } from "./types"

const templatePath = fileURLToPath(
  new URL("./seed-template.sql", import.meta.url),
)

const devUserIdSql =
  "(SELECT user_id FROM user_identities WHERE provider = 'dev' AND provider_user_id = 'dev')"

export function buildSeedSql(
  measurements: SeedMeasurement[],
  now = new Date(),
): string {
  const template = readFileSync(templatePath, "utf8")
  const rows = measurements.map(buildSeedRow).join(",\n")
  const latestWeightKg = measurements.at(-1)?.weightKg ?? null

  return template
    .replaceAll("{{timestamp}}", sqlString(now.toISOString()))
    .replaceAll("{{devUserId}}", devUserIdSql)
    .replace(
      "{{measurementFields}}",
      sqlString(JSON.stringify(OPTIONAL_MEASUREMENT_FIELDS)),
    )
    .replace(
      "{{waterTargetMl}}",
      String(suggestedWaterTargetMl(latestWeightKg)),
    )
    .replace("{{waterStopTime}}", sqlString(DEFAULT_WATER_STOP_TIME))
    .replace(
      "{{waterContainerName}}",
      sqlString(translate("pt-BR", "water.defaultContainerName")),
    )
    .replace("{{waterContainerMl}}", String(DEFAULT_WATER_CONTAINER_ML))
    .replace("{{rows}}", rows)
}

function buildSeedRow(measurement: SeedMeasurement): string {
  const timestamp = `${measurement.date}T08:00:00.000Z`

  return `  (
    ${sqlString(`${seedIdPrefix}${measurement.date}`)},
    ${devUserIdSql},
    ${sqlString(measurement.date)},
    ${measurement.weightKg},
    ${sqlNullableNumber(measurement.bodyFatPercentage)},
    ${sqlNullableNumber(measurement.musclePercentage)},
    ${sqlNullableNumber(measurement.restingMetabolismKcal)},
    ${sqlNullableNumber(measurement.waistCm)},
    ${sqlNullableNumber(measurement.sleepHours)},
    ${sqlNullableNumber(measurement.disposition)},
    ${sqlString(timestamp)},
    ${sqlString(timestamp)}
  )`
}

function sqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`
}

function sqlNullableNumber(value: number | null): string {
  return value === null ? "NULL" : String(value)
}
