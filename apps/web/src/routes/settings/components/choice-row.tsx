import { useState } from "react"

import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { OptionRow } from "@/components/ui/option-row"
import { SettingsRow } from "@/routes/settings/components/settings-row"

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
    <Sheet onOpenChange={setOpen} open={open} wide="popover">
      <SheetTrigger asChild>
        <SettingsRow
          aria-haspopup="dialog"
          caret
          disabled={disabled}
          label={label}
          // The choices are words, so digits keep the text's own spacing.
          value={<span className="proportional-nums">{currentLabel}</span>}
        />
      </SheetTrigger>
      <SheetContent align="end" aria-describedby={undefined}>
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
