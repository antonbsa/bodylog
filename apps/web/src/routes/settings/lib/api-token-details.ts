import type { ApiTokenSummary } from "@contracts/api-tokens"
import type { Translate } from "@/lib/language"
import { formatDisplayDateFromIso, toIsoDate } from "@/lib/date-format"

/** The secondary line of a token row: last four characters, creation and last use, as local dates. */
export function formatApiTokenDetails(
  token: ApiTokenSummary,
  t: Translate,
): string {
  const lastUse = token.lastUsedAt
    ? t("settings.tokens.lastUsed", { date: formatLocalDate(token.lastUsedAt) })
    : t("settings.tokens.neverUsed")

  return t("settings.tokens.details", {
    created: formatLocalDate(token.createdAt),
    lastFour: token.lastFour,
    lastUse,
  })
}

function formatLocalDate(timestamp: string): string {
  return formatDisplayDateFromIso(toIsoDate(new Date(timestamp)))
}
