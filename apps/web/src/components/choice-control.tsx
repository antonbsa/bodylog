import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control"

/** A segmented control over typed options; Radix reports a string, matched back to its option. */
export function ChoiceControl<T extends string>({
  label,
  onChange,
  options,
  value,
}: {
  label: string
  onChange: (value: T) => void
  options: ReadonlyArray<{ label: string; value: T }>
  value: T
}) {
  return (
    <SegmentedControl
      aria-label={label}
      onValueChange={(next) => {
        const option = options.find((item) => item.value === next)

        if (option) {
          onChange(option.value)
        }
      }}
      value={value}
    >
      {options.map((option) => (
        <SegmentedControlItem key={option.value} value={option.value}>
          {option.label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  )
}
