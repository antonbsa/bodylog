import type { Ref, SyntheticEvent } from "react"
import { ClockCounterClockwise } from "@phosphor-icons/react/dist/csr/ClockCounterClockwise"
import { Minus } from "@phosphor-icons/react/dist/csr/Minus"
import { Plus } from "@phosphor-icons/react/dist/csr/Plus"

import {
  FieldDescription,
  FieldError,
  FieldHeading,
  FieldLabel,
  FieldRow,
} from "@/components/ui/field"
import { inputClass } from "@/components/ui/input"
import { useLanguage } from "@/hooks/use-language"
import { cn } from "@/lib/utils"
import { MetricIcon, type MetricIconKey } from "@/components/metric-icon"
import { MaskedNumberInput } from "@/components/masked-number-input"
import type { NumericFieldInput } from "@/lib/numeric-field"
import { IconButton } from "@/components/ui/icon-button"

type NumberFieldProps = {
  caption?: string
  config: NumericFieldInput
  digits: string
  /** Tints the input and marks the hint with a clock; the card around it takes `bg-due`. */
  due?: boolean
  error: string
  hint: string
  id: string
  inputRef: Ref<HTMLInputElement>
  metric?: MetricIconKey
  onBlur: () => void
  onDigitsChange: (digits: string) => void
  onStep?: (direction: 1 | -1) => void
}

// iOS closes the keyboard when focus leaves the input, so stop the buttons from taking focus on press.
const keepInputFocus = (event: SyntheticEvent) => event.preventDefault()

/** A labeled masked number row; the label, caption and previous-value hint (or the error in its place) form one block centered on the input. */
export function NumberField({
  caption,
  config,
  digits,
  due = false,
  error,
  hint,
  id,
  inputRef,
  metric,
  onBlur,
  onDigitsChange,
  onStep,
}: NumberFieldProps) {
  const { t } = useLanguage()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`

  return (
    <FieldRow>
      <div className="flex min-h-control items-center justify-between gap-3">
        <FieldHeading>
          <FieldLabel className="flex items-baseline gap-2" htmlFor={id}>
            {metric ? (
              <MetricIcon className="hidden xs:block" metric={metric} />
            ) : null}
            {t(config.label)}
          </FieldLabel>
          {caption ? (
            <FieldDescription className="min-h-4">{caption}</FieldDescription>
          ) : null}
          {hint || error ? (
            <>
              {/* Both stay in the DOM for aria-describedby; the hint is only visually hidden while an error shows. */}
              {hint ? (
                <FieldDescription
                  className={cn(
                    error ? "sr-only" : "min-h-4",
                    due &&
                      "flex items-center gap-1 font-medium text-foreground",
                  )}
                  id={hintId}
                >
                  {due ? (
                    <ClockCounterClockwise
                      aria-hidden="true"
                      className="shrink-0 text-primary"
                      size={12}
                      weight="bold"
                    />
                  ) : null}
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
        </FieldHeading>
        <div className="flex items-center gap-1">
          {onStep ? (
            <IconButton
              aria-label={t("entry.sleep.decrease")}
              onMouseDown={keepInputFocus}
              onPointerDown={keepInputFocus}
              onClick={() => onStep(-1)}
              variant="filled"
            >
              <Minus aria-hidden="true" weight="bold" />
            </IconButton>
          ) : null}
          <MaskedNumberInput
            aria-describedby={`${hintId} ${errorId}`}
            aria-invalid={error ? true : undefined}
            className={cn(
              inputClass,
              "h-control border-transparent px-3 text-right tabular-nums",
              due ? "bg-due-input" : "bg-muted",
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
            <IconButton
              aria-label={t("entry.sleep.increase")}
              onMouseDown={keepInputFocus}
              onPointerDown={keepInputFocus}
              onClick={() => onStep(1)}
              variant="filled"
            >
              <Plus aria-hidden="true" weight="bold" />
            </IconButton>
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
    </FieldRow>
  )
}
