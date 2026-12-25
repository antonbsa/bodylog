import type { Translate } from "@domain/messages"
import type {
  CsvImportPreview,
  CsvImportResult,
  CsvImportRowError,
} from "@contracts/measurements"

export type ImportErrorGroup = {
  column: string
  errors: CsvImportRowError[]
  message: string
}

/** Toast after a confirmed import, e.g. `5 medidas importadas (3 novas, 2 atualizadas) · 1 inválida pulada`. */
export function formatImportResultMessage(
  result: CsvImportResult,
  t: Translate,
): string {
  const message = t("settings.import.result", {
    created: t("settings.import.created", { count: result.created }),
    total: t("settings.import.measurements", {
      count: result.created + result.updated,
    }),
    updated: t("settings.import.updated", { count: result.updated }),
  })

  return result.skippedInvalid > 0
    ? t("settings.import.resultWithSkipped", {
        result: message,
        skipped: t("settings.import.skipped", { count: result.skippedInvalid }),
      })
    : message
}

/** The action the preview dialog offers; null when confirming would write nothing. */
export function getImportAction(
  preview: CsvImportPreview,
  t: Translate,
): { label: string; skipInvalid: boolean } | null {
  if (preview.counts.created + preview.counts.updated === 0) {
    return null
  }

  return preview.counts.invalid > 0
    ? { label: t("settings.import.skipInvalid"), skipInvalid: true }
    : { label: t("settings.import.confirm"), skipInvalid: false }
}

/** Groups row errors by column and message, in the order each group first appears in the file. */
export function groupImportErrors(
  errors: CsvImportRowError[],
): ImportErrorGroup[] {
  const groups = new Map<string, ImportErrorGroup>()

  for (const error of errors) {
    const key = JSON.stringify([error.column, error.message])
    const group = groups.get(key)

    if (group) {
      group.errors.push(error)
    } else {
      groups.set(key, {
        column: error.column,
        errors: [error],
        message: error.message,
      })
    }
  }

  return [...groups.values()]
}

/** Splits a group's message into a title naming the column, like "Sono: número inválido", and the hint that follows it. */
export function describeImportErrorGroup(group: ImportErrorGroup): {
  hint: string
  title: string
} {
  const [reason = "", ...rest] = group.message.split(/(?<=\.)\s+/)
  const shortReason = reason.replace(/\.$/, "")
  const namesColumn = shortReason
    .toLocaleLowerCase("pt-BR")
    .startsWith(group.column.toLocaleLowerCase("pt-BR"))

  return {
    hint: rest.join(" "),
    title: namesColumn
      ? shortReason
      : `${group.column}: ${shortReason.charAt(0).toLocaleLowerCase("pt-BR")}${shortReason.slice(1)}`,
  }
}
