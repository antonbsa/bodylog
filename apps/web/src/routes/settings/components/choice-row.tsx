import { useState } from "react"
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"

import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { OptionRow } from "@/components/ui/option-row"
import { settingsRowClass } from "@/routes/settings/components/settings-row"

export type Choice<T extends string> = {
  /** Sets the language of the option's own text, for names that stay in their language. */
  lang?: string
  label: string
  value: T
}

/** A settings row showing the current choice that opens a single-choice sheet; choosing closes the sheet and reports the value, even when it is the current one. */
export function ChoiceRow<T extends string>({
  choices,
  current,
  disabled = false,
  label,
  onChoose,
}: {
  choices: readonly Choice<T>[]
  current: T
  disabled?: boolean
  label: string
  onChoose: (value: T) => void
}) {
  const [open, setOpen] = useState(false)
  const currentLabel = choices.find((choice) => choice.value === current)?.label

  return (
    <Sheet onOpenChange={setOpen} open={open}>
      <SheetTrigger asChild>
        <button
          aria-haspopup="dialog"
          className={settingsRowClass}
          disabled={disabled}
          type="button"
        >
          {label}
          <span className="flex items-center gap-1 text-muted-foreground">
            {currentLabel}
            <CaretRight aria-hidden size={20} weight="bold" />
          </span>
        </button>
      </SheetTrigger>
      <SheetContent aria-describedby={undefined}>
        <SheetTitle>{label}</SheetTitle>
        <div
          aria-label={label}
          className="flex flex-col gap-1"
          role="radiogroup"
        >
          {choices.map((choice) => (
            <OptionRow
              key={choice.value}
              lang={choice.lang}
              onClick={() => {
                setOpen(false)
                onChoose(choice.value)
              }}
              selected={choice.value === current}
            >
              {choice.label}
            </OptionRow>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  )
}
