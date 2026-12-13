import { useState, type SubmitEvent } from "react"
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
import { inputClass } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { Button } from "@/components/busy-button"
import { useLanguage } from "@/hooks/use-language"
import { MaskedNumberInput } from "@/components/masked-number-input"
import {
  HEIGHT_FIELD,
  validateHeightDigits,
} from "@/routes/settings/lib/height"
import { numberToMaskedDigits } from "@/lib/numeric-mask"

type HeightDialogProps = {
  heightCm: number | null
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (heightCm: number) => void
  open: boolean
}

/** Edits the height BMI is computed from; mounted only while open, so each opening starts from the stored value. */
export function HeightDialog({
  heightCm,
  isSaving,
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
          <HeightForm heightCm={heightCm} isSaving={isSaving} onSave={onSave} />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function HeightForm({
  heightCm,
  isSaving,
  onSave,
}: Pick<HeightDialogProps, "heightCm" | "isSaving" | "onSave">) {
  const { t } = useLanguage()
  const [digits, setDigits] = useState(() =>
    numberToMaskedDigits(heightCm, HEIGHT_FIELD.decimals),
  )
  const [showError, setShowError] = useState(false)
  const error = validateHeightDigits(digits, t)

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setShowError(true)

    if (error === "" && !isSaving) {
      onSave(Number(digits))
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
            className={cn("h-control text-right tabular-nums", inputClass)}
            decimals={HEIGHT_FIELD.decimals}
            digits={digits}
            id="field-height"
            maxDigits={HEIGHT_FIELD.maxDigits}
            onBlur={() => setShowError(digits !== "")}
            onDigitsChange={setDigits}
          />
          <span aria-hidden="true" className="text-base text-muted-foreground">
            {HEIGHT_FIELD.unit}
          </span>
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
