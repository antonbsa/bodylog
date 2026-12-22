import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

type TimePickerProps = {
  disabled?: boolean
  error: string
  hideLabel?: boolean
  hint?: string
  id: string
  label: string
  onChange: (time: string) => void
  value: string
}

/** The pattern for every time input: the native picker (the established mobile choice) in a labeled field. */
export function TimePicker({
  disabled,
  error,
  hideLabel = false,
  hint,
  id,
  label,
  onChange,
  value,
}: TimePickerProps) {
  const hintId = `${id}-hint`
  const errorId = `${id}-error`

  return (
    <Field>
      <FieldLabel className={hideLabel ? "sr-only" : undefined} htmlFor={id}>
        {label}
      </FieldLabel>
      <Input
        aria-describedby={hint ? `${hintId} ${errorId}` : errorId}
        aria-invalid={error ? true : undefined}
        disabled={disabled}
        id={id}
        onChange={(event) => onChange(event.target.value)}
        type="time"
        value={value}
      />
      {hint ? <FieldDescription id={hintId}>{hint}</FieldDescription> : null}
      <FieldError id={errorId} role={error ? "alert" : undefined}>
        {error}
      </FieldError>
    </Field>
  )
}
