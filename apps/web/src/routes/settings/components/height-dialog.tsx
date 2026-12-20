import { useState, type SubmitEvent } from "react"

import { useUnsavedEditsFlag } from "@/hooks/use-unsaved-edits-flag"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import type { LengthUnit } from "@domain/units"
import { inputClass } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { Button } from "@/components/busy-button"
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
  heightCm,
  isSaving,
  lengthUnit,
  onOpenChange,
  onSave,
  open,
}: HeightDialogProps) {
  const { t } = useLanguage()

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t("settings.height.label")}</DialogTitle>
        </DialogHeader>
        {open ? (
          <HeightForm
            heightCm={heightCm}
            isSaving={isSaving}
            lengthUnit={lengthUnit}
            onSave={onSave}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function HeightForm({
  heightCm,
  isSaving,
  lengthUnit,
  onSave,
}: Pick<HeightDialogProps, "heightCm" | "isSaving" | "lengthUnit" | "onSave">) {
  const { t } = useLanguage()
  const [digits, setDigits] = useState(() =>
    heightToDigits(heightCm, lengthUnit),
  )
  const [showError, setShowError] = useState(false)
  const shown = heightToDigits(heightCm, lengthUnit)
  useUnsavedEditsFlag(
    digits.primary !== shown.primary || digits.secondary !== shown.secondary,
  )
  const error = validateHeightDigits(digits, lengthUnit, t)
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
    <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
      <Field>
        <FieldLabel htmlFor="field-height">
          {t("settings.height.label")}
        </FieldLabel>
        <div className="flex items-center gap-2">
          <MaskedNumberInput
            aria-describedby="field-height-hint field-height-error"
            aria-invalid={showError && error ? true : undefined}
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
          <span aria-hidden="true" className="text-base text-muted-foreground">
            {isImperial ? "ft" : HEIGHT_FIELD.unit}
          </span>
          {isImperial ? (
            <>
              <MaskedNumberInput
                aria-describedby="field-height-hint field-height-error"
                aria-invalid={showError && error ? true : undefined}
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
        <FieldError id="field-height-error">
          {showError ? error : ""}
        </FieldError>
      </Field>
      <DialogFooter>
        <DialogClose asChild>
          <Button disabled={isSaving} type="button" variant="secondary">
            {t("common.cancel")}
          </Button>
        </DialogClose>
        <Button
          busy={isSaving}
          busyLabel={t("common.saving")}
          disabled={isSaving}
          type="submit"
          variant="primary"
        >
          {t("common.save")}
        </Button>
      </DialogFooter>
    </form>
  )
}
