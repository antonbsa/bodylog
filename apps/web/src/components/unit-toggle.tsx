import { SegmentIndicator } from "@/components/ui/segment-indicator"
import { useLanguage } from "@/hooks/use-language"
import { useUnits } from "@/hooks/use-units"
import type { TrendUnit } from "@/lib/trend-metrics"

const UNITS: readonly TrendUnit[] = ["%", "mass"]

/** "% / kg" as one button: a click anywhere on it, even on the current unit, changes to the other. */
export function UnitToggle({
  onChange,
  unit,
}: {
  onChange: (unit: TrendUnit) => void
  unit: TrendUnit
}) {
  const { t } = useLanguage()
  const units = useUnits()
  const labelOf = (item: TrendUnit) => (item === "mass" ? units.weight : item)

  return (
    <button
      aria-label={`${t("trends.unit")}: ${labelOf(unit)}`}
      className="relative flex w-full gap-1 rounded-lg bg-muted p-1 transition outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-98 active:bg-border"
      data-slot="unit-toggle"
      onClick={() => onChange(unit === "mass" ? "%" : "mass")}
      type="button"
    >
      <SegmentIndicator />
      {UNITS.map((item) => (
        <span
          className="relative grid min-h-tap flex-1 place-items-center rounded-md px-1 text-base font-medium text-muted-foreground transition-colors duration-200 data-[state=checked]:text-foreground"
          data-state={item === unit ? "checked" : "unchecked"}
          key={item}
        >
          {labelOf(item)}
        </span>
      ))}
    </button>
  )
}
