import {
  JOINT_KEYS,
  jointMetricKey,
  jointMetricLabel,
  jointOfMetricKey,
  type JointMetricKey,
} from "../../../../../domain/joints"
import type { JointKey } from "../../../../../contracts/measurements"

export type JointCsvField = JointMetricKey

export type CsvField =
  | "bodyFatPercentage"
  | "createdAt"
  | "alcohol"
  | "date"
  | "disposition"
  | "energy"
  | "musclePercentage"
  | "notes"
  | "offProtocol"
  | "restingMetabolismKcal"
  | "sick"
  | "sleepHours"
  | "updatedAt"
  | "waistCm"
  | "weightKg"
  | JointCsvField

export const jointCsvField = jointMetricKey

/** `joint_pain_knee_right`, the canonical column of a joint (ADR 0058). */
export function jointCsvHeader(joint: JointKey): string {
  return `joint_pain_${joint.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)}`
}

/** The joint behind a joint pain field, or undefined for any other field. */
export function jointOfCsvField(field: CsvField): JointKey | undefined {
  return jointOfMetricKey(field) ?? undefined
}

/** How the importer reads a column and where the exporter takes its cell from. */
export type CsvColumnKind =
  | "date"
  | "flag"
  | "joint"
  | "number"
  | "text"
  | "timestamp"

export type CsvColumnSpec = {
  /** Canonical English, pt-BR snake_case and pt-BR/es spreadsheet header; the first one is the export header and names the field in messages. */
  aliases: string[]
  /** What the import-format page tells an agent about the column. */
  description: string
  kind: CsvColumnKind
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

/** The Entry label ("Dor · Joelho direito") is the spreadsheet header of a joint. */
const JOINT_COLUMNS = Object.fromEntries(
  JOINT_KEYS.map((joint) => [
    jointCsvField(joint),
    {
      aliases: [jointCsvHeader(joint), jointMetricLabel(joint)],
      description: `Pain in the ${JOINT_NAMES[joint]} over the last 24 hours, from 1 (mild) to 5 (strong). No pain stays empty, never 0; see Joint pain.`,
      kind: "joint",
      type: "integer",
      unit: "-",
    },
  ]),
) as Record<JointCsvField, CsvColumnSpec>

/**
 * Every CSV column, typed on every `CsvField` so a new field can't ship without an entry.
 * The key order is the export's column order and the import-format page's row order.
 */
export const CSV_COLUMNS: Record<CsvField, CsvColumnSpec> = {
  date: {
    aliases: ["date", "data", "Fecha"],
    description: "Day of the measurement. Required. One measurement per date.",
    kind: "date",
    type: "date",
    unit: "-",
  },
  weightKg: {
    aliases: ["weight_kg", "peso_kg", "Peso"],
    description: "Body weight. Required.",
    kind: "number",
    type: "decimal",
    unit: "kg",
  },
  bodyFatPercentage: {
    aliases: [
      "body_fat_percentage",
      "gordura_percentual",
      "Gordura",
      "Grasa corporal",
    ],
    description: "Body fat percentage.",
    kind: "number",
    type: "decimal",
    unit: "%",
  },
  musclePercentage: {
    aliases: ["muscle_percentage", "musculo_percentual", "Músculo"],
    description: "Muscle mass percentage.",
    kind: "number",
    type: "decimal",
    unit: "%",
  },
  restingMetabolismKcal: {
    aliases: [
      "resting_metabolism_kcal",
      "metabolismo_basal_kcal",
      "Metabolismo basal",
      "Metabolismo",
    ],
    description:
      "Resting metabolism. Fractional values are rounded; `1.696` is read as 1696.",
    kind: "number",
    type: "decimal",
    unit: "kcal",
  },
  waistCm: {
    aliases: ["waist_cm", "cintura_cm", "Cintura"],
    description: "Waist circumference.",
    kind: "number",
    type: "decimal",
    unit: "cm",
  },
  sleepHours: {
    aliases: ["sleep_hours", "sono_horas", "Sono", "Sueño"],
    description: "Hours slept the previous night, as a decimal (7.5 = 7h30).",
    kind: "number",
    type: "decimal",
    unit: "h",
  },
  disposition: {
    aliases: [
      "disposition",
      "disposicao",
      "Disposição",
      "Ánimo",
      "Estado de ánimo",
    ],
    description: "Mood of the day, from 1 (worst) to 5 (best).",
    kind: "number",
    type: "integer",
    unit: "-",
  },
  energy: {
    aliases: ["energy", "energia", "Energia"],
    description:
      "Energy and focus of the previous day, from 1 (no energy) to 5 (energized).",
    kind: "number",
    type: "integer",
    unit: "-",
  },
  alcohol: {
    aliases: ["alcohol", "alcool", "Álcool"],
    description:
      "Alcohol of the previous day: 0 none, 1 little (1 to 2 drinks), 2 moderate (3 to 4), 3 a lot (5 or more). 1 drink = a can of beer, a glass of wine or a shot of spirits.",
    kind: "number",
    type: "integer",
    unit: "-",
  },
  offProtocol: {
    aliases: [
      "off_protocol",
      "fora_do_padrao",
      "fora_do_protocolo",
      "Fora do padrão",
      "Fuera de protocolo",
      "Pesaje fuera de protocolo",
    ],
    description:
      "Weigh-in outside the usual routine (another time, after eating, drinking or training, or another scale). Set with `1`, `true`, `sim` or `x`; see Flag fields.",
    kind: "flag",
    type: "flag",
    unit: "-",
  },
  sick: {
    aliases: ["sick", "doente", "Doente", "Enfermo"],
    description:
      "Sick or with symptoms. Set with `1`, `true`, `sim` or `x`; see Flag fields.",
    kind: "flag",
    type: "flag",
    unit: "-",
  },
  ...JOINT_COLUMNS,
  notes: {
    aliases: ["notes", "notas"],
    description: "Free text.",
    kind: "text",
    type: "text",
    unit: "-",
  },
  createdAt: {
    aliases: ["created_at"],
    description:
      "When the measurement was created. Keeps the original value of the measurement. Only present in BodyLog exports.",
    kind: "timestamp",
    type: "ISO 8601 timestamp",
    unit: "-",
  },
  updatedAt: {
    aliases: ["updated_at"],
    description:
      "When the measurement was last changed. Keeps the original value; without the column, the import time is used. Only present in BodyLog exports.",
    kind: "timestamp",
    type: "ISO 8601 timestamp",
    unit: "-",
  },
}

/** The columns in table order, each with its field. */
export const CSV_COLUMN_LIST = (
  Object.entries(CSV_COLUMNS) as Array<[CsvField, CsvColumnSpec]>
).map(([field, column]) => ({ ...column, field }))

/** Whether a cell holds a measurement; a row with none of them is "no measurement". */
export function isValueColumn(column: CsvColumnSpec): boolean {
  return column.kind !== "date" && column.kind !== "timestamp"
}

/** Lowercase, accents stripped, and `_`, `-` and whitespace collapsed to one space. */
export function normalizeHeader(header: string): string {
  return header
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[_\-\s]+/g, " ")
    .trim()
}

const FIELD_BY_HEADER = new Map<string, CsvField>(
  CSV_COLUMN_LIST.flatMap(({ aliases, field }) =>
    aliases.map((alias) => [normalizeHeader(alias), field] as const),
  ),
)

export function findCsvField(header: string): CsvField | undefined {
  return FIELD_BY_HEADER.get(normalizeHeader(header))
}
