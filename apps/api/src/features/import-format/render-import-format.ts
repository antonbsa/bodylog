import { JOINT_KEYS, JOINT_PAIN_LIMIT } from "../../../../../domain/joints"
import type { JointKey } from "../../../../../contracts/measurements"
import { MEASUREMENT_LIMITS } from "../../../../../domain/measurement"
import {
  FIELD_ALIASES,
  jointCsvField,
  jointOfCsvField,
  type CsvField,
  type JointCsvField,
} from "../csv/csv-columns"

type FieldDescription = {
  description: string
  type: string
  unit: string
}

/** English joint names for the agent-facing page; the web labels are pt-BR. */
const JOINT_NAMES: Record<JointKey, string> = {
  neck: "neck",
  shoulderLeft: "left shoulder",
  shoulderRight: "right shoulder",
  elbowLeft: "left elbow",
  elbowRight: "right elbow",
  wristLeft: "left wrist",
  wristRight: "right wrist",
  lowerBack: "lower back",
  hipLeft: "left hip",
  hipRight: "right hip",
  kneeLeft: "left knee",
  kneeRight: "right knee",
  ankleLeft: "left ankle",
  ankleRight: "right ankle",
}

const JOINT_DESCRIPTIONS = Object.fromEntries(
  JOINT_KEYS.map((joint) => [
    jointCsvField(joint),
    {
      description: `Pain in the ${JOINT_NAMES[joint]} over the last 24 hours, from 1 (mild) to 5 (strong). No pain stays empty, never 0; see Joint pain.`,
      type: "integer",
      unit: "-",
    },
  ]),
) as Record<JointCsvField, FieldDescription>

/** Typed on every `CsvField` so a new field can't ship without a description on the page. */
const FIELD_DESCRIPTIONS: Record<CsvField, FieldDescription> = {
  ...JOINT_DESCRIPTIONS,
  date: {
    description: "Day of the measurement. Required. One measurement per date.",
    type: "date",
    unit: "-",
  },
  weightKg: {
    description: "Body weight. Required.",
    type: "decimal",
    unit: "kg",
  },
  bodyFatPercentage: {
    description: "Body fat percentage.",
    type: "decimal",
    unit: "%",
  },
  musclePercentage: {
    description: "Muscle mass percentage.",
    type: "decimal",
    unit: "%",
  },
  restingMetabolismKcal: {
    description:
      "Resting metabolism. Fractional values are rounded; `1.696` is read as 1696.",
    type: "decimal",
    unit: "kcal",
  },
  waistCm: {
    description: "Waist circumference.",
    type: "decimal",
    unit: "cm",
  },
  sleepHours: {
    description: "Hours slept the previous night, as a decimal (7.5 = 7h30).",
    type: "decimal",
    unit: "h",
  },
  disposition: {
    description: "Mood of the day, from 1 (worst) to 5 (best).",
    type: "integer",
    unit: "-",
  },
  energy: {
    description:
      "Energy and focus of the previous day, from 1 (no energy) to 5 (energized).",
    type: "integer",
    unit: "-",
  },
  alcohol: {
    description:
      "Alcohol of the previous day: 0 none, 1 little (1 to 2 drinks), 2 moderate (3 to 4), 3 a lot (5 or more). 1 drink = a can of beer, a glass of wine or a shot of spirits.",
    type: "integer",
    unit: "-",
  },
  offProtocol: {
    description:
      "Weigh-in outside the usual routine (another time, after eating, drinking or training, or another scale). Set with `1`, `true`, `sim` or `x`; see Flag fields.",
    type: "flag",
    unit: "-",
  },
  sick: {
    description:
      "Sick or with symptoms. Set with `1`, `true`, `sim` or `x`; see Flag fields.",
    type: "flag",
    unit: "-",
  },
  notes: {
    description: "Free text.",
    type: "text",
    unit: "-",
  },
  createdAt: {
    description:
      "When the measurement was created. Keeps the original value of the measurement. Only present in BodyLog exports.",
    type: "ISO 8601 timestamp",
    unit: "-",
  },
  updatedAt: {
    description:
      "When the measurement was last changed. Keeps the original value; without the column, the import time is used. Only present in BodyLog exports.",
    type: "ISO 8601 timestamp",
    unit: "-",
  },
}

const EXAMPLE_CSV = `date,weight_kg,body_fat_percentage,muscle_percentage,resting_metabolism_kcal,waist_cm,sleep_hours,disposition,joint_pain_knee_right,notes
2026-06-01,82.4,21.5,38.2,1696,92,7.5,4,2,Leg workout
2026-06-02,82.1,,,,,6,3,,
2026-06-03,81.9,21.3,,,,,,,`

function limitsOf(field: CsvField): string {
  if (jointOfCsvField(field)) {
    return `${JOINT_PAIN_LIMIT.min} to ${JOINT_PAIN_LIMIT.max} (integer)`
  }

  if (!(field in MEASUREMENT_LIMITS)) {
    return "-"
  }

  const limit = MEASUREMENT_LIMITS[field as keyof typeof MEASUREMENT_LIMITS]
  const range = `${limit.min} to ${limit.max}`

  return "integer" in limit ? `${range} (integer)` : range
}

function fieldRow(field: CsvField): string {
  const { description, type, unit } = FIELD_DESCRIPTIONS[field]
  const [canonical = "", ...others] = FIELD_ALIASES[field]
  const aliases = others.map((alias) => `\`${alias}\``).join(", ") || "-"

  return `| \`${canonical}\` | ${aliases} | ${type} | ${unit} | ${limitsOf(field)} | ${description} |`
}

/** Markdown page that tells an agent how to turn a spreadsheet into a CSV the importer accepts. */
export function renderImportFormat(): string {
  const rows = (Object.keys(FIELD_ALIASES) as CsvField[]).map(fieldRow)

  return `# BodyLog CSV import format

These instructions are for an agent that converts a person's spreadsheet into a CSV file that BodyLog imports. Extract only the data this format describes, never invent or estimate values, and don't ask questions during the conversion: whatever doesn't fit is left out and goes in the list of what was left out.

## Fields

Only \`date\` and \`weight_kg\` are required. Always use the canonical header (the first column of the table). The "Other headers" column lists the names the importer also accepts; matching ignores case, accents and the difference between \`_\`, \`-\` and a space. Values outside the limits make the row invalid.

| Canonical header | Other headers | Type | Unit | Limits | Description |
| --- | --- | --- | --- | --- | --- |
${rows.join("\n")}

## Flag fields

\`off_protocol\` and \`sick\` are flags, not numbers: \`1\`, \`true\`, \`sim\` or \`x\` (in any case) set the field, and any other value makes the row invalid. An empty cell keeps the stored value, so a CSV can only set a flag, never clear it. When generating the file, use \`1\` to set a flag and leave the cell empty when the spreadsheet doesn't indicate it.

## Joint pain

The \`joint_pain_*\` columns record the pain of each joint over the last 24 hours, from \`1\` to \`5\`. No pain, or unknown, stays empty: BodyLog doesn't store \`0\`, and an empty cell keeps the stored value, so a CSV can only record pain, never erase it. Include only the columns of the joints the spreadsheet has.

## Output format

Generate the file in this single format:

- Canonical English headers (\`date\`, \`weight_kg\`, ...).
- Delimiter \`,\`.
- Dates as \`YYYY-MM-DD\`.
- Numbers with a decimal point, no thousands separator and no units.
- UTF-8 encoding.

The importer also accepts \`D/M/YYYY\` dates, decimal commas, the \`;\` delimiter and Windows-1252, but don't use them when generating the file.

## Conversion rules

1. Work out which spreadsheet column matches each field. A column with no matching field (for example BMI, or fat in kg) is dropped, not converted. Data outside the format doesn't go in the file.
2. Dates: if any date in the column has a part greater than 12, infer the day/month order from it. If none does, the order can't be determined and every row of that column is left out. If the year is missing, use the current year.
3. If a date appears in more than one row, all rows of that date are left out. The file can't have the same date twice.
4. Remove units and symbols (\`82,4 kg\` becomes \`82.4\`, \`21%\` becomes \`21\`). A loose or ill-defined value, or one that doesn't fit the field (a range like \`6-7\`, text where a number goes, a value outside the limits), leaves the whole row out.
5. An unknown value stays empty. Never estimate it or fill it with a default.
6. If the spreadsheet has no column for a field, don't include that column in the file. An empty cell also keeps the stored value of that date (an import never erases a value). You don't know which dates already have a record, so a row with an unknown weight goes in the file with \`weight_kg\` empty; on a new date the preview marks it invalid and the person can skip it there.
7. Rows with no value besides the date are ignored; completely empty rows too.

## created_at and updated_at

These columns exist only in BodyLog exports. If the spreadsheet is a BodyLog export, keep them as they are. In any other case, don't include them and never create or invent them. Without \`updated_at\`, BodyLog uses the import time.

## Valid example

\`\`\`csv
${EXAMPLE_CSV}
\`\`\`

## Last step

Hand the person the CSV file and the list of what was left out: dropped columns and patterns of ignored rows, each with example rows. If they want adjustments, make them in a second round. The person imports the file in Settings, in BodyLog, and checks the preview before confirming.
`
}
