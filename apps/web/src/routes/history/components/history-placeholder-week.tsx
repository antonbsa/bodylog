import { useLanguage } from "@/hooks/use-language"
import { useUnits } from "@/hooks/use-units"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { Button } from "@/components/busy-button"
import { Skeleton } from "@/components/skeleton"
import { HistoryRow } from "@/routes/history/components/history-row"
import { WeekAverages } from "@/routes/history/components/week-averages"
import { WeekTitle } from "@/routes/history/components/week-title"
import { getHistoryLayout } from "@/routes/history/lib/history-columns"
import type { HistoryView } from "@/routes/history/lib/history-view"
import type { OptionalMeasurementField } from "@contracts/auth"

// Placeholder rows besides the average; a typical week card has about this many records.
const PLACEHOLDER_ROWS = 5

/** Stands in for a week card while loading or after a failed load, so the screen keeps its height. */
export function HistoryPlaceholderWeek({
  enabled,
  error,
  onRetry,
  view,
}: {
  enabled: readonly OptionalMeasurementField[]
  error: string | null
  onRetry: () => void
  view: HistoryView
}) {
  const { t } = useLanguage()
  const units = useUnits()
  const layout = getHistoryLayout(view, enabled, units)

  return (
    <section aria-busy={error === null} aria-label={t("history.week")}>
      <WeekTitle>
        {error === null ? (
          <>
            <Skeleton className="h-4 w-field" />
            <Skeleton className="h-4 w-8" />
          </>
        ) : (
          <>
            <span>—</span>
            <span className="tabular-nums">—</span>
          </>
        )}
      </WeekTitle>
      <Card
        className={cn("px-0 py-1", layout.listMinHeightClass)}
        data-slot="history-list"
      >
        {error !== null ? (
          <div
            className="grid h-full justify-items-start gap-3 px-4 py-3 text-base"
            role="alert"
          >
            <p>{error}</p>
            <Button onClick={onRetry} type="button" variant="secondary">
              {t("common.retry")}
            </Button>
          </div>
        ) : (
          <>
            <WeekAverages averages={null} layout={layout} />
            <div className="divide-y divide-border">
              {Array.from({ length: PLACEHOLDER_ROWS }, (_, index) => (
                <HistoryRow key={index} layout={layout} measurement={null} />
              ))}
            </div>
          </>
        )}
      </Card>
    </section>
  )
}
