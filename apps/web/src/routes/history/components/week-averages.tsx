import { useLanguage } from "@/hooks/use-language"
import { useUnits } from "@/hooks/use-units"
import { cn } from "@/lib/utils"
import { Skeleton } from "@/components/skeleton"
import { toDisplayValueOrNull } from "@/lib/units"
import { HistoryValue } from "@/routes/history/components/history-value"
import type { HistoryLayout } from "@/routes/history/lib/history-columns"
import type { DetailedValues } from "@/routes/history/lib/history-view"

/** Pinned average block; it carries the column headings so they stay next to their values while scrolling. `averages` null means loading: values become skeletons. */
export function WeekAverages({
  averages,
  layout,
}: {
  averages: DetailedValues | null
  layout: HistoryLayout
}) {
  const { t } = useLanguage()
  const units = useUnits()

  return (
    // The padding lines the values up with the day rows below.
    <div
      className={cn(
        "sticky top-0 z-10 rounded-t-xl bg-card py-1",
        layout.averagePadClass,
      )}
      data-slot="history-average"
    >
      <div
        className={cn("rounded-md bg-muted py-2", layout.averageInnerPadClass)}
      >
        <div
          aria-hidden
          className={cn("grid text-xs text-muted-foreground", layout.gapClass)}
          data-slot="history-columns"
          style={layout.style}
          data-view={layout.view}
        >
          {layout.columns.map((column) =>
            column.type === "value" ? (
              <span className={column.header.className} key={column.key}>
                {column.label(t)}
                {column.header.showUnit ? (
                  <small className="block text-xs font-normal opacity-80">
                    {column.unit}
                  </small>
                ) : null}
              </span>
            ) : (
              <span key={column.key} />
            ),
          )}
        </div>
        <div
          className={cn(
            "grid min-h-8 items-center font-semibold",
            layout.gapClass,
            layout.averageValuesClass,
          )}
          data-slot="history-average-values"
          data-view={layout.view}
          style={layout.style}
        >
          {layout.columns.map((column) => {
            if (column.type === "date") {
              return (
                <span
                  className={cn(
                    "text-left font-medium text-muted-foreground",
                    column.averageLabelClass,
                  )}
                  key={column.key}
                >
                  {t("history.average")}
                </span>
              )
            }

            if (column.type === "markers") {
              return <span key={column.key} />
            }

            return averages ? (
              <HistoryValue
                column={column}
                decimals={column.averageDecimals}
                key={column.key}
                value={toDisplayValueOrNull(
                  column.key,
                  averages[column.key],
                  units,
                )}
              />
            ) : (
              <Skeleton
                className={column.averageSkeletonClass}
                key={column.key}
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}
