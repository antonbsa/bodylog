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

/** The Entry label ("Dor · Joelho direito") is the spreadsheet header of a joint. */
const JOINT_ALIASES = Object.fromEntries(
  JOINT_KEYS.map((joint) => [
    jointCsvField(joint),
    [jointCsvHeader(joint), jointMetricLabel(joint)],
  ]),
) as Record<JointCsvField, string[]>

/** Canonical English, pt-BR snake_case and pt-BR/es spreadsheet header of each field; the first one names the field in messages. */
export const FIELD_ALIASES: Record<CsvField, string[]> = {
  ...JOINT_ALIASES,
  date: ["date", "data", "Fecha"],
  weightKg: ["weight_kg", "peso_kg", "Peso"],
  bodyFatPercentage: [
    "body_fat_percentage",
    "gordura_percentual",
    "Gordura",
    "Grasa corporal",
  ],
  musclePercentage: ["muscle_percentage", "musculo_percentual", "Músculo"],
  restingMetabolismKcal: [
    "resting_metabolism_kcal",
    "metabolismo_basal_kcal",
    "Metabolismo basal",
    "Metabolismo",
  ],
  waistCm: ["waist_cm", "cintura_cm", "Cintura"],
  sleepHours: ["sleep_hours", "sono_horas", "Sono", "Sueño"],
  disposition: [
    "disposition",
    "disposicao",
    "Disposição",
    "Ánimo",
    "Estado de ánimo",
  ],
  energy: ["energy", "energia", "Energia"],
  alcohol: ["alcohol", "alcool", "Álcool"],
  offProtocol: [
    "off_protocol",
    "fora_do_padrao",
    "fora_do_protocolo",
    "Fora do padrão",
    "Fuera de protocolo",
    "Pesaje fuera de protocolo",
  ],
  sick: ["sick", "doente", "Doente", "Enfermo"],
  notes: ["notes", "notas"],
  createdAt: ["created_at"],
  updatedAt: ["updated_at"],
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
  (Object.entries(FIELD_ALIASES) as Array<[CsvField, string[]]>).flatMap(
    ([field, aliases]) =>
      aliases.map((alias) => [normalizeHeader(alias), field] as const),
  ),
)

export function findCsvField(header: string): CsvField | undefined {
  return FIELD_BY_HEADER.get(normalizeHeader(header))
}
