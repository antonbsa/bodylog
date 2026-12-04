import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

type FlagFieldProps = {
  id: string
  label: string
  /** Checked reports true and unchecked reports null: a flag is never stored as false. */
  onChange: (value: true | null) => void
  value: true | null
}

/** Switch row for a measurement flag. */
export function FlagField({ id, label, onChange, value }: FlagFieldProps) {
  return (
    <Label
      className="flex min-h-control w-full cursor-pointer items-center justify-between gap-3 py-2 text-base font-normal not-first:border-t not-first:border-border"
      htmlFor={id}
    >
      {label}
      <Switch
        checked={value === true}
        id={id}
        onCheckedChange={(checked) => onChange(checked ? true : null)}
      />
    </Label>
  )
}
