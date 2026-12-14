import type { Ref, SyntheticEvent } from "react"
import { Minus } from "@phosphor-icons/react/dist/csr/Minus"
import { Plus } from "@phosphor-icons/react/dist/csr/Plus"

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { inputClass } from "@/components/ui/input"
import { useLanguage } from "@/hooks/use-language"
import { cn } from "@/lib/utils"
import { MaskedNumberInput } from "@/components/masked-number-input"
import type { NumericFieldConfig } from "@/lib/measurement-form"

type NumberFieldProps = {
  caption?: string
  config: NumericFieldConfig
  digits: string
  error: string
  hint: string
  id: string
  inputRef: Ref<HTMLInputElement>
  onBlur: () => void
  onDigitsChange: (digits: string) => void
  onStep?: (direction: 1 | -1) => void
}

// iOS closes the keyboard when focus leaves the input, so stop the buttons from taking focus on press.
const keepInputFocus = (event: SyntheticEvent) => event.preventDefault()

const stepClass =
  "grid size-tap shrink-0 place-items-center rounded-full bg-muted text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"

/** A labeled masked number row; the label, caption and previous-value hint (or the error in its place) form one block centered on the input. */
export function NumberField({
  caption,
  config,
  digits,
  error,
  hint,
  id,
  inputRef,
  onBlur,
  onDigitsChange,
  onStep,
}: NumberFieldProps) {
  const { t } = useLanguage()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`

  return (
    <Field className="gap-0 py-2 not-first:border-t not-first:border-border">
      <div className="flex min-h-control items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <FieldLabel htmlFor={id}>{t(config.label)}</FieldLabel>
          {caption ? (
            <FieldDescription className="min-h-4">{caption}</FieldDescription>
          ) : null}
          {hint || error ? (
            <>
              {/* Both stay in the DOM for aria-describedby; the hint is only visually hidden while an error shows. */}
              {hint ? (
                <FieldDescription
                  className={error ? "sr-only" : "min-h-4"}
                  id={hintId}
                >
                  {hint}
                </FieldDescription>
              ) : null}
              {error ? (
                <FieldError className="min-h-0 text-xs" id={errorId}>
                  {error}
                </FieldError>
              ) : null}
            </>
          ) : null}
        </div>
        <div className="flex items-center gap-1">
          {onStep ? (
            <button
              aria-label={t("entry.sleep.decrease")}
              className={stepClass}
              onMouseDown={keepInputFocus}
              onPointerDown={keepInputFocus}
              onClick={() => onStep(-1)}
              type="button"
            >
              <Minus aria-hidden="true" size={20} weight="bold" />
            </button>
          ) : null}
          <MaskedNumberInput
            aria-describedby={`${hintId} ${errorId}`}
            aria-invalid={error ? true : undefined}
            className={cn(
              inputClass,
              "h-control border-transparent bg-muted px-3 text-right tabular-nums",
              onStep ? "w-field-sm px-2" : "w-field",
            )}
            decimals={config.decimals}
            digits={digits}
            id={id}
            inputRef={inputRef}
            maxDigits={config.maxDigits}
            onBlur={onBlur}
            onDigitsChange={onDigitsChange}
          />
          {onStep ? (
            <button
              aria-label={t("entry.sleep.increase")}
              className={stepClass}
              onMouseDown={keepInputFocus}
              onPointerDown={keepInputFocus}
              onClick={() => onStep(1)}
              type="button"
            >
              <Plus aria-hidden="true" size={20} weight="bold" />
            </button>
          ) : null}
          <span
            aria-hidden="true"
            className={cn(
              "text-sm text-muted-foreground",
              onStep ? "w-6" : "w-8",
            )}
          >
            {config.unit}
          </span>
        </div>
      </div>
    </Field>
  )
}
