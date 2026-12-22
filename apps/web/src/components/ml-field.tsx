import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { inputClass } from "@/components/ui/input"
import { MaskedNumberInput } from "@/components/masked-number-input"
import { cn } from "@/lib/utils"

type MlFieldProps = {
  digits: string
  error: string
  hideLabel?: boolean
  hint?: string
  id: string
  label: string
  maxDigits: number
  onDigitsChange: (digits: string) => void
}

/** A labeled whole-millilitre input; `hideLabel` keeps the label for screen readers when a title already shows it. */
export function MlField({
  digits,
  error,
  hideLabel = false,
  hint,
  id,
  label,
  maxDigits,
  onDigitsChange,
}: MlFieldProps) {
  return (
    <Field>
      <FieldLabel className={cn(hideLabel && "sr-only")} htmlFor={id}>
        {label}
      </FieldLabel>
      <div className="flex items-center gap-2">
        <MaskedNumberInput
          aria-describedby={`${id}-hint ${id}-error`}
          aria-invalid={error ? true : undefined}
          className={cn(inputClass, "h-control text-right tabular-nums")}
          decimals={0}
          digits={digits}
          id={id}
          maxDigits={maxDigits}
          onDigitsChange={onDigitsChange}
        />
        <span aria-hidden="true" className="text-base text-muted-foreground">
          ml
        </span>
      </div>
      {hint ? (
        <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>
      ) : null}
      <FieldError id={`${id}-error`} role={error ? "alert" : undefined}>
        {error}
      </FieldError>
    </Field>
  )
}
