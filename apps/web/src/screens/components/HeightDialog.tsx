import { useState, type SubmitEvent } from "react"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "../../components/Button"
import { HEIGHT_FIELD, validateHeightDigits } from "../../utils/height"
import { numberToMaskedDigits } from "../../utils/numeric-mask"
import { NumberField } from "./NumberField"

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
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Altura</DialogTitle>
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
  const [digits, setDigits] = useState(() =>
    numberToMaskedDigits(heightCm, HEIGHT_FIELD.decimals),
  )
  const [showError, setShowError] = useState(false)
  const error = validateHeightDigits(digits)

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setShowError(true)

    if (error === "" && !isSaving) {
      onSave(Number(digits))
    }
  }

  return (
    <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
      <NumberField
        config={HEIGHT_FIELD}
        digits={digits}
        error={showError ? error : ""}
        hint="Usada no cálculo do IMC"
        id="field-height"
        inputRef={null}
        onBlur={() => setShowError(digits !== "")}
        onDigitsChange={setDigits}
      />
      <DialogFooter>
        <DialogClose asChild>
          <Button disabled={isSaving} type="button" variant="secondary">
            Cancelar
          </Button>
        </DialogClose>
        <Button
          busy={isSaving}
          busyLabel="Salvando…"
          disabled={isSaving}
          type="submit"
          variant="primary"
        >
          Salvar
        </Button>
      </DialogFooter>
    </form>
  )
}
