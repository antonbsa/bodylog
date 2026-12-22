import { useState, type SubmitEvent } from "react"

import {
  FormSheet,
  FormSheetClose,
  FormSheetContent,
  FormSheetForm,
  FormSheetLayout,
  FormSheetSubmit,
} from "@/components/ui/form-sheet"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import type { LengthUnit } from "@domain/units"
import { inputClass } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/hooks/use-language"
import { MaskedNumberInput } from "@/components/masked-number-input"
import {
  FEET_FIELD,
  HEIGHT_FIELD,
  INCHES_FIELD,
  heightToDigits,
  heightToSave,
  validateHeightDigits,
} from "@/routes/settings/lib/height"

type HeightDialogProps = {
  /** The failure of the last save, shown next to the field. */
  error: string
  heightCm: number | null
  isSaving: boolean
  /** The account's length unit: cm, or feet and inches. */
  lengthUnit: LengthUnit
  onOpenChange: (open: boolean) => void
  onSave: (heightCm: number) => void
  open: boolean
}

/** Edits the height BMI is computed from; mounted only while open, so each opening starts from the stored value. */
export function HeightDialog({
  onOpenChange,
  open,
  ...form
}: HeightDialogProps) {
  return (
    <FormSheet onOpenChange={onOpenChange} open={open}>
      <FormSheetContent aria-describedby={undefined}>
        <HeightForm {...form} />
      </FormSheetContent>
    </FormSheet>
  )
}

function HeightForm({
  error: saveError,
  heightCm,
  isSaving,
  lengthUnit,
  onSave,
}: Omit<HeightDialogProps, "onOpenChange" | "open">) {
  const { t } = useLanguage()
  const [digits, setDigits] = useState(() =>
    heightToDigits(heightCm, lengthUnit),
  )
  const [showError, setShowError] = useState(false)
  const error = validateHeightDigits(digits, lengthUnit, t)
  const shownError = showError && error ? error : saveError
  const isImperial = lengthUnit === "in"
  const inputClassName = cn("h-control text-right tabular-nums", inputClass)

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setShowError(true)

    const height = heightToSave(digits, lengthUnit, heightCm)

    if (error === "" && height !== null && !isSaving) {
      onSave(height)
    }
  }

  return (
    <FormSheetForm onSubmit={handleSubmit}>
      <FormSheetLayout
        action={
          <FormSheetSubmit
            busy={isSaving}
            busyLabel={t("common.saving")}
            disabled={isSaving}
          >
            {t("common.save")}
          </FormSheetSubmit>
        }
        cancel={
          <FormSheetClose disabled={isSaving}>
            {t("common.cancel")}
          </FormSheetClose>
        }
        title={t("settings.height.label")}
      >
        <Field>
          <FieldLabel className="sr-only" htmlFor="field-height">
            {t("settings.height.label")}
          </FieldLabel>
          <div className="flex items-center gap-2">
            <MaskedNumberInput
              aria-describedby="field-height-hint field-height-error"
              aria-invalid={shownError ? true : undefined}
              className={inputClassName}
              decimals={0}
              digits={digits.primary}
              id="field-height"
              maxDigits={
                isImperial ? FEET_FIELD.maxDigits : HEIGHT_FIELD.maxDigits
              }
              onBlur={() => setShowError(digits.primary !== "")}
              onDigitsChange={(primary) =>
                setDigits((current) => ({ ...current, primary }))
              }
            />
            <span
              aria-hidden="true"
              className="text-base text-muted-foreground"
            >
              {isImperial ? "ft" : HEIGHT_FIELD.unit}
            </span>
            {isImperial ? (
              <>
                <MaskedNumberInput
                  aria-describedby="field-height-hint field-height-error"
                  aria-invalid={shownError ? true : undefined}
                  aria-label={t("settings.height.inches")}
                  className={inputClassName}
                  decimals={0}
                  digits={digits.secondary}
                  id="field-height-inches"
                  maxDigits={INCHES_FIELD.maxDigits}
                  onBlur={() => setShowError(digits.primary !== "")}
                  onDigitsChange={(secondary) =>
                    setDigits((current) => ({ ...current, secondary }))
                  }
                />
                <span
                  aria-hidden="true"
                  className="text-base text-muted-foreground"
                >
                  in
                </span>
              </>
            ) : null}
          </div>
          <FieldDescription id="field-height-hint">
            {t("settings.height.hint")}
          </FieldDescription>
          <FieldError
            id="field-height-error"
            role={shownError ? "alert" : undefined}
          >
            {shownError}
          </FieldError>
        </Field>
      </FormSheetLayout>
    </FormSheetForm>
  )
}
