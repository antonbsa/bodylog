import * as React from "react"

import { useSelectOnTouch } from "@/hooks/use-select-on-touch"
import { cn } from "@/lib/utils"

/** Shared by every text-like control, so inputs, textareas and the masked number input look the same. */
export const inputClass =
  "w-full min-w-0 rounded-md border border-input bg-card px-4 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"

/** The one text field: 48px tall with 16px text, which also keeps iOS from zooming on focus. */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  const selectOnTouch = useSelectOnTouch()

  return (
    <input
      {...selectOnTouch}
      className={cn("h-control", inputClass, className)}
      data-slot="input"
      type={type}
      {...props}
    />
  )
}

export { Input }
