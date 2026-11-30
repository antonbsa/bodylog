import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

type TimePickerProps = {
  disabled?: boolean
  hint?: string
  id: string
  label: string
  onChange: (time: string) => void
  value: string
}

/** The pattern for every time input: the native picker (the established mobile choice) in a labeled field. */
export function TimePicker({
  disabled,
  hint,
  id,
  label,
  onChange,
  value,
}: TimePickerProps) {
  const hintId = `${id}-hint`

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        aria-describedby={hint ? hintId : undefined}
        disabled={disabled}
        id={id}
        onChange={(event) => onChange(event.target.value)}
        type="time"
        value={value}
      />
      {hint ? <FieldDescription id={hintId}>{hint}</FieldDescription> : null}
    </Field>
  )
}
