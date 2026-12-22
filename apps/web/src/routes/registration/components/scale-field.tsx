import {
  Field,
  FieldDescription,
  FieldHeading,
  FieldLabel,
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
  onChange,
  options,
  value,
}: ScaleFieldProps) {
  const labelId = `${id}-label`

  return (
    <Field
      className={cn(
        "gap-0 py-2 not-first:border-t not-first:border-border",
        className,
      )}
    >
      <div className="flex min-h-control items-center">
        <FieldHeading>
          <FieldLabel id={labelId}>{label}</FieldLabel>
          {caption ? <FieldDescription>{caption}</FieldDescription> : null}
          {hint ? (
            <FieldDescription className="min-h-4">{hint}</FieldDescription>
          ) : null}
        </FieldHeading>
      </div>
      <SegmentedControl
        aria-labelledby={labelId}
        className={`mt-1 mb-2 grid ${GRID_COLUMNS[options.length] ?? "grid-cols-5"} gap-2 bg-transparent p-0`}
        onValueChange={(next) => onChange(Number(next))}
        value={value === null ? "" : String(value)}
      >
        {options.map((option) => (
          <SegmentedControlItem
            className="min-h-control bg-muted text-foreground data-checked:bg-primary data-checked:font-semibold data-checked:text-primary-foreground data-checked:shadow-none"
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
    </Field>
  )
}
