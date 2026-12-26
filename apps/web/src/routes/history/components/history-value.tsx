import { useLanguage } from "@/hooks/use-language"
import { cn } from "@/lib/utils"
import { formatFixed, formatOneDecimal } from "@/lib/number-format"
import type { ValueColumn } from "@/routes/history/lib/history-columns"

const MISSING = "—"

/** A value as its column shows it: a bare number (unit in the heading) or a number followed by its unit. */
export function HistoryValue({
  bold,
  column,
  decimals,
  value,
}: {
  bold?: boolean
  column: Pick<ValueColumn, "display" | "unit">
  decimals: number
  value: number | null
}) {
  const { language } = useLanguage()

  if (column.display === "with-unit") {
    return (
      <span className="text-right tabular-nums">
        {value === null ? (
          MISSING
        ) : (
          <>
            {formatOneDecimal(language, value)}
            <small className="ml-1 text-xs font-normal text-muted-foreground">
              {column.unit}
            </small>
          </>
        )}
      </span>
    )
  }

  return (
    <span
      className={cn(
        "text-right whitespace-nowrap",
        bold && "font-semibold",
        value === null && "text-muted-foreground",
      )}
    >
      {value === null ? MISSING : formatFixed(language, value, decimals)}
    </span>
  )
}
