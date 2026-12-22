import { MetricIcon, type MetricIconKey } from "@/components/metric-icon"
import { FieldHeading, FieldRow } from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

type FlagFieldProps = {
  caption?: string
  id: string
  label: string
  metric: MetricIconKey
  /** Checked reports true and unchecked reports null: a flag is never stored as false. */
  onChange: (value: true | null) => void
  value: true | null
}

/** Switch row for a measurement flag. */
export function FlagField({
  caption,
  id,
  label,
  metric,
  onChange,
  value,
}: FlagFieldProps) {
  return (
    <FieldRow
      asChild
      className="flex min-h-control w-full cursor-pointer items-center justify-between gap-3 text-base font-normal"
    >
      <Label htmlFor={id}>
        <FieldHeading asChild>
          <span>
            <span className="flex items-baseline gap-2">
              <MetricIcon className="hidden xs:block" metric={metric} />
              {label}
            </span>
            {caption ? (
              <span className="text-xs text-muted-foreground">{caption}</span>
            ) : null}
          </span>
        </FieldHeading>
        <Switch
          checked={value === true}
          id={id}
          onCheckedChange={(checked) => onChange(checked ? true : null)}
        />
      </Label>
    </FieldRow>
  )
}
