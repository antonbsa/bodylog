import * as React from "react"
import { Check } from "@phosphor-icons/react/dist/csr/Check"

import { cn } from "@/lib/utils"

/** A 48px row of a list inside a sheet; passing `selected` makes it a radio with a check column, or with a stronger fill alone when it has an `icon`. */
export function OptionRow({
  children,
  className,
  icon,
  selected,
  value,
  ...props
}: Omit<React.ComponentProps<"button">, "value"> & {
  /** Leading icon; it takes the place of the check. */
  icon?: React.ReactNode
  selected?: boolean
  /** Secondary text at the end of the row. */
  value?: React.ReactNode
}) {
  const isChoice = selected !== undefined

  return (
    <button
      aria-checked={selected}
      className={cn(
        "flex min-h-control items-center gap-3 rounded-md px-3 text-left text-base font-medium text-foreground transition-colors outline-none hover:bg-muted active:bg-border focus-visible:ring-3 focus-visible:ring-ring/50",
        selected && (icon ? "bg-border hover:bg-border" : "bg-muted"),
        className,
      )}
      role={isChoice ? "radio" : undefined}
      type="button"
      {...props}
    >
      {isChoice && !icon ? (
        <span className="w-6 shrink-0">
          {selected ? <Check aria-hidden size={20} weight="bold" /> : null}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        {icon}
        <span className="min-w-0 wrap-break-word">{children}</span>
      </span>
      {value === undefined ? null : (
        <span className="shrink-0 text-sm font-normal text-muted-foreground tabular-nums">
          {value}
        </span>
      )}
    </button>
  )
}
