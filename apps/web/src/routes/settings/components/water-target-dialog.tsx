import { useState, type SubmitEvent } from "react"

import { Button } from "@/components/ui/button"
import {
  FormSheet,
  FormSheetClose,
  FormSheetContent,
  FormSheetForm,
  FormSheetLayout,
  FormSheetSubmit,
} from "@/components/ui/form-sheet"
import { MlField } from "@/components/ml-field"
import { useLanguage } from "@/hooks/use-language"
import { formatDisplayNumber } from "@/lib/number-format"
import { parseMlDigits } from "@/lib/water-amount"
import {
  suggestedWaterTargetMl,
  WATER_TARGET_MAX_ML,
  WATER_TARGET_MIN_ML,
} from "@domain/water"

type WaterTargetDialogProps = {
  /** The API's refusal of the last save, shown next to the field. */
  error: string
  isSaving: boolean
  /** The latest recorded weight, for the Suggest button. */
  latestWeightKg: number | null
  onOpenChange: (open: boolean) => void
  onSave: (targetMl: number) => void
  open: boolean
  targetMl: number
}

/** Edits the daily Water target; mounted only while open, so each opening starts from the stored value. */
export function WaterTargetDialog({
  open,
  onOpenChange,
  ...form
}: WaterTargetDialogProps) {
  return (
    <FormSheet onOpenChange={onOpenChange} open={open}>
      <FormSheetContent aria-describedby={undefined}>
        <TargetForm {...form} />
      </FormSheetContent>
    </FormSheet>
  )
}

function TargetForm({
  error,
  isSaving,
  latestWeightKg,
  onSave,
  targetMl,
}: Omit<WaterTargetDialogProps, "onOpenChange" | "open">) {
  const { language, t } = useLanguage()
  const [digits, setDigits] = useState(String(targetMl))
  const [showRangeError, setShowRangeError] = useState(false)
  const value = parseMlDigits(digits, WATER_TARGET_MIN_ML, WATER_TARGET_MAX_ML)

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setShowRangeError(true)

    if (value !== null && !isSaving) {
      onSave(value)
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
        title={t("settings.water.target")}
      >
        <MlField
          digits={digits}
          error={
            showRangeError && value === null
              ? t("water.amountRange", {
                  max: formatDisplayNumber(language, WATER_TARGET_MAX_ML),
                  min: formatDisplayNumber(language, WATER_TARGET_MIN_ML),
                })
              : error
          }
          hideLabel
          hint={t("settings.water.suggestNote")}
          id="field-water-target"
          label={t("settings.water.target")}
          maxDigits={5}
          onDigitsChange={setDigits}
        />
        <Button
          onClick={() =>
            setDigits(String(suggestedWaterTargetMl(latestWeightKg)))
          }
          type="button"
          variant="plain"
        >
          {t("settings.water.suggest")}
        </Button>
      </FormSheetLayout>
    </FormSheetForm>
  )
}
