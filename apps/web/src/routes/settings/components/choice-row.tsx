import { useState } from "react"
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"
import { Check } from "@phosphor-icons/react/dist/csr/Check"

import { cn } from "@/lib/utils"
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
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
          {choices.map((choice) => {
            const isCurrent = choice.value === current

            return (
              <button
                aria-checked={isCurrent}
                className={cn(
                  "flex min-h-control items-center gap-3 rounded-md px-3 text-left text-base font-medium text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  isCurrent && "bg-muted",
                )}
                key={choice.value}
                lang={choice.lang}
                onClick={() => {
                  setOpen(false)
                  onChoose(choice.value)
                }}
                role="radio"
                type="button"
              >
                <span className="w-6">
                  {isCurrent ? (
                    <Check aria-hidden size={20} weight="bold" />
                  ) : null}
                </span>
                {choice.label}
              </button>
            )
          })}
        </div>
      </SheetContent>
    </Sheet>
  )
}
