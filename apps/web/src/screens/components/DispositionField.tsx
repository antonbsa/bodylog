import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control"

const DISPOSITION_VALUES = [1, 2, 3, 4, 5]

type DispositionFieldProps = {
  hint: string
  onChange: (value: number | null) => void
  value: number | null
}

/** Segmented 1-5 control; tapping the selected value clears it. */
export function DispositionField({
  hint,
  onChange,
  value,
}: DispositionFieldProps) {
  return (
    <Field className="gap-0 pt-2 not-first:border-t not-first:border-border">
      <div className="flex min-h-control items-center">
        <div className="flex min-w-0 flex-col">
          <FieldLabel id="disposition-label">Disposição</FieldLabel>
          <FieldDescription className="min-h-4 text-xs">
            {hint}
          </FieldDescription>
        </div>
      </div>
      <SegmentedControl
        aria-labelledby="disposition-label"
        className="mt-1 mb-2 grid grid-cols-5 gap-2 bg-transparent p-0"
        onValueChange={(next) => onChange(Number(next))}
        value={value === null ? "" : String(value)}
      >
        {DISPOSITION_VALUES.map((option) => (
          <SegmentedControlItem
            className="min-h-control bg-muted text-foreground data-checked:bg-primary data-checked:font-semibold data-checked:text-primary-foreground data-checked:shadow-none"
            key={option}
            // Radix never reports a click on the selected radio, so clearing is handled here.
            onClick={() => {
              if (value === option) {
                onChange(null)
              }
            }}
            value={String(option)}
          >
            {option}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <div
        aria-hidden="true"
        className="flex justify-between px-1 text-xs text-muted-foreground"
      >
        <span>Indisposto</span>
        <span>Disposto</span>
      </div>
      <div className="min-h-3" />
    </Field>
  )
}
