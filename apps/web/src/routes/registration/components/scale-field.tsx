import { MetricIcon, type MetricIconKey } from "@/components/metric-icon"
import {
  FieldDescription,
  FieldHeading,
  FieldLabel,
  FieldRow,
} from "@/components/ui/field"
import { cn } from "@/lib/utils"
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control"

export type ScaleOption = {
  /** Small second line under the label, for options that need a legend. */
  detail?: string
  label: string
  value: number
}

type ScaleFieldProps = {
  caption?: string
  className?: string
  /** The end labels sit under the first and last option. */
  endLabels?: { high: string; low: string }
  hint: string
  id: string
  label: string
  metric?: MetricIconKey
  onChange: (value: number | null) => void
  options: readonly ScaleOption[]
  value: number | null
}

// Literal class names so Tailwind finds them.
const GRID_COLUMNS: Record<number, string> = {
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
}

/** Segmented scale; tapping the selected option clears it. */
export function ScaleField({
  caption,
  className,
  endLabels,
  hint,
  id,
  label,
  metric,
  onChange,
  options,
  value,
}: ScaleFieldProps) {
  const labelId = `${id}-label`
  const isChosen = (index: number) =>
    value !== null && options[index]?.value === value

  return (
    <FieldRow className={className}>
      <div className="flex min-h-control items-center">
        <FieldHeading>
          <FieldLabel className="flex items-baseline gap-2" id={labelId}>
            {metric ? <MetricIcon metric={metric} /> : null}
            {label}
          </FieldLabel>
          {caption ? <FieldDescription>{caption}</FieldDescription> : null}
          {hint ? (
            <FieldDescription className="min-h-4">{hint}</FieldDescription>
          ) : null}
        </FieldHeading>
      </div>
      <SegmentedControl
        aria-labelledby={labelId}
        className={`mt-1 mb-2 grid ${GRID_COLUMNS[options.length] ?? "grid-cols-5"}`}
        indicatorClass="bg-primary shadow-none"
        onValueChange={(next) => onChange(Number(next))}
        value={value === null ? "" : String(value)}
      >
        {options.map((option, index) => (
          <SegmentedControlItem
            className={cn(
              "text-foreground data-checked:font-semibold data-checked:text-primary-foreground",
              // The fill already sets the chosen option apart, so its sides need no line.
              index > 0 && [
                "segment-divider before:transition-opacity",
                isChosen(index) || isChosen(index - 1)
                  ? "before:opacity-0"
                  : "before:opacity-50",
              ],
            )}
            key={option.value}
            // Radix never reports a click on the selected radio, so clearing is handled here.
            onClick={() => {
              if (value === option.value) {
                onChange(null)
              }
            }}
            value={String(option.value)}
          >
            {option.detail ? (
              // Word labels like "Moderado" don't fit four columns at base size.
              <span className="flex flex-col items-center text-sm leading-tight">
                {option.label}
                <span className="text-xs font-normal">{option.detail}</span>
              </span>
            ) : (
              option.label
            )}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      {endLabels ? (
        <div
          aria-hidden="true"
          className="flex justify-between px-1 text-xs text-muted-foreground"
        >
          <span>{endLabels.low}</span>
          <span>{endLabels.high}</span>
        </div>
      ) : null}
    </FieldRow>
  )
}
