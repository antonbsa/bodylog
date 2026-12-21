import { useState, type SubmitEvent } from "react"

import { MlField } from "@/components/ml-field"
import {
  FormSheet,
  FormSheetClose,
  FormSheetContent,
  FormSheetForm,
  FormSheetLayout,
  FormSheetSubmit,
} from "@/components/ui/form-sheet"
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control"
import { useLanguage } from "@/hooks/use-language"
import { formatDisplayNumber } from "@/lib/number-format"
import { resolveWaterAdjust, type WaterAdjustMode } from "@/lib/water-adjust"
import { WATER_LOG_MAX_ML, WATER_LOG_MIN_ML } from "@domain/water"

type WaterAdjustDialogProps = {
  /** The failure of the last save, shown next to the field. */
  error: string
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  /** The signed amount: negative when removing. */
  onSave: (amountMl: number) => void
  open: boolean
  /** Today's total, the most that Remove accepts. */
  totalMl: number
}

/** Adds any amount to today's water or removes some of it; mounted only while open, so each opening starts empty. */
export function WaterAdjustDialog({
  onOpenChange,
  open,
  ...form
}: WaterAdjustDialogProps) {
  return (
    <FormSheet onOpenChange={onOpenChange} open={open}>
      <FormSheetContent aria-describedby={undefined}>
        <AdjustForm {...form} />
      </FormSheetContent>
    </FormSheet>
  )
}

function AdjustForm({
  error: saveError,
  isSaving,
  onSave,
  totalMl,
}: Omit<WaterAdjustDialogProps, "onOpenChange" | "open">) {
  const { language, t } = useLanguage()
  const [mode, setMode] = useState<WaterAdjustMode>("add")
  const [digits, setDigits] = useState("")
  const [showError, setShowError] = useState(false)
  const result = resolveWaterAdjust({ digits, mode, totalMl })
  const error = !showError
    ? saveError
    : "error" in result
      ? result.error === "range"
        ? t("water.amountRange", {
            max: formatDisplayNumber(language, WATER_LOG_MAX_ML),
            min: formatDisplayNumber(language, WATER_LOG_MIN_ML),
          })
        : t("water.removeMax", {
            ml: formatDisplayNumber(language, result.maxMl),
          })
      : saveError

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    // Off for a valid amount: once saved, the refreshed total could refuse the same removal while the form closes.
    setShowError("error" in result)

    if ("amountMl" in result && !isSaving) {
      onSave(result.amountMl)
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
            {mode === "add" ? t("water.adjustAdd") : t("water.adjustRemove")}
          </FormSheetSubmit>
        }
        cancel={
          <FormSheetClose disabled={isSaving}>
            {t("common.cancel")}
          </FormSheetClose>
        }
        title={t("water.adjustTitle")}
      >
        <SegmentedControl
          aria-label={t("water.adjustMode")}
          className="mb-2"
          onValueChange={(value) => setMode(value as WaterAdjustMode)}
          value={mode}
        >
          <SegmentedControlItem value="add">
            {t("water.adjustAdd")}
          </SegmentedControlItem>
          <SegmentedControlItem value="remove">
            {t("water.adjustRemove")}
          </SegmentedControlItem>
        </SegmentedControl>
        <MlField
          digits={digits}
          error={error}
          id="field-water-amount"
          label={t("water.amount")}
          maxDigits={4}
          onDigitsChange={setDigits}
        />
      </FormSheetLayout>
    </FormSheetForm>
  )
}
