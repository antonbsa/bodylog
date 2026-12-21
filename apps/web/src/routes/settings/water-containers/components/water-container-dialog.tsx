import { useState, type SubmitEvent } from "react"

import { ApiError } from "@errors"
import { formatApiErrorMessage } from "@/lib/error-text"
import { Button } from "@/components/ui/button"
import {
  FormSheet,
  FormSheetClose,
  FormSheetContent,
  FormSheetForm,
  FormSheetLayout,
  FormSheetSubmit,
} from "@/components/ui/form-sheet"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { MlField } from "@/components/ml-field"
import { useLanguage } from "@/hooks/use-language"
import { formatDisplayNumber } from "@/lib/number-format"
import { parseMlDigits } from "@/lib/water-amount"
import type { WaterContainer, WaterContainerInput } from "@contracts/water"
import {
  WATER_CONTAINER_MAX_ML,
  WATER_CONTAINER_MIN_ML,
  WATER_CONTAINER_NAME_MAX_LENGTH,
} from "@domain/water"

type WaterContainerDialogProps = {
  /** The container being edited; null while adding one. */
  container: WaterContainer | null
  /** The API's refusal of the last save or delete, shown next to the fields. */
  error: unknown
  isBusy: boolean
  /** Whether the container being edited can be deleted: false for a new one and for the last one. */
  canDelete: boolean
  onDelete: () => void
  onOpenChange: (open: boolean) => void
  onSave: (input: WaterContainerInput) => void
  open: boolean
}

/** Adds or edits a container, or starts deleting it; mounted only while open, so each opening starts from the stored values. */
export function WaterContainerDialog({
  open,
  onOpenChange,
  ...form
}: WaterContainerDialogProps) {
  return (
    <FormSheet onOpenChange={onOpenChange} open={open}>
      <FormSheetContent
        aria-describedby={undefined}
        // Editing opens without focusing a field so the phone keyboard stays down; adding focuses the name.
        onOpenAutoFocus={(event) => {
          if (form.container) {
            event.preventDefault()
            ;(event.currentTarget as HTMLElement | null)?.focus()
          }
        }}
      >
        <ContainerForm {...form} />
      </FormSheetContent>
    </FormSheet>
  )
}

function ContainerForm({
  container,
  canDelete,
  error,
  isBusy,
  onDelete,
  onSave,
}: Omit<WaterContainerDialogProps, "onOpenChange" | "open">) {
  const { language, t } = useLanguage()
  const message = error ? formatApiErrorMessage(language, error) : ""
  const nameError =
    error instanceof ApiError && error.code === "WATER_CONTAINER_NAME_TAKEN"
  const [name, setName] = useState(container?.name ?? "")
  const [digits, setDigits] = useState(
    container ? String(container.capacityMl) : "",
  )
  const [showRangeError, setShowRangeError] = useState(false)
  const capacityMl = parseMlDigits(
    digits,
    WATER_CONTAINER_MIN_ML,
    WATER_CONTAINER_MAX_ML,
  )
  const trimmedName = name.trim()

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setShowRangeError(true)

    if (trimmedName !== "" && capacityMl !== null && !isBusy) {
      onSave({ capacityMl, name: trimmedName })
    }
  }

  return (
    <FormSheetForm onSubmit={handleSubmit}>
      <FormSheetLayout
        action={
          <FormSheetSubmit
            busy={isBusy}
            busyLabel={t("common.saving")}
            disabled={isBusy}
          >
            {t("common.save")}
          </FormSheetSubmit>
        }
        cancel={
          <FormSheetClose disabled={isBusy}>
            {t("common.cancel")}
          </FormSheetClose>
        }
        extraAction={
          canDelete ? (
            <Button
              disabled={isBusy}
              onClick={onDelete}
              type="button"
              variant="plain-danger"
            >
              {t("common.delete")}
            </Button>
          ) : null
        }
        title={
          container
            ? t("settings.water.containerEdit")
            : t("settings.water.containerAdd")
        }
      >
        <Field>
          <FieldLabel htmlFor="field-container-name">
            {t("settings.water.containerName")}
          </FieldLabel>
          <Input
            aria-describedby="field-container-name-error"
            id="field-container-name"
            maxLength={WATER_CONTAINER_NAME_MAX_LENGTH}
            onChange={(event) => setName(event.target.value)}
            value={name}
          />
          <FieldError id="field-container-name-error">
            {nameError ? message : ""}
          </FieldError>
        </Field>
        <MlField
          digits={digits}
          error={
            showRangeError && capacityMl === null
              ? t("water.amountRange", {
                  max: formatDisplayNumber(language, WATER_CONTAINER_MAX_ML),
                  min: formatDisplayNumber(language, WATER_CONTAINER_MIN_ML),
                })
              : ""
          }
          id="field-container-capacity"
          label={t("settings.water.containerCapacity")}
          maxDigits={4}
          onDigitsChange={setDigits}
        />
        {message && !nameError ? (
          <p className="text-sm text-destructive" role="alert">
            {message}
          </p>
        ) : null}
      </FormSheetLayout>
    </FormSheetForm>
  )
}
