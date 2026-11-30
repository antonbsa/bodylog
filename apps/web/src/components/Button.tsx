import type { ComponentProps, ReactNode } from "react"

import { Button as UiButton } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

type ButtonProps = ComponentProps<typeof UiButton> & {
  busy?: boolean
  busyLabel?: string
  fullWidth?: boolean
}

/** Shows `busyLabel` after a spinner while `busy`; both labels stay in one grid cell so the width is the wider of the two. */
export function BusyLabel({
  busy,
  busyLabel,
  children,
  className,
}: {
  busy: boolean
  busyLabel: string
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={cn("inline-grid items-center justify-items-center", className)}
      data-slot="busy-label"
    >
      <span
        className={cn(
          "col-start-1 row-start-1 inline-flex items-center gap-2",
          busy ? "invisible" : "visible",
        )}
      >
        {children}
      </span>
      <span
        className={cn(
          "col-start-1 row-start-1 inline-flex items-center gap-2",
          busy ? "visible" : "invisible",
        )}
      >
        <Spinner />
        {busyLabel}
      </span>
    </span>
  )
}

export function Button({
  busy = false,
  busyLabel,
  children,
  className,
  fullWidth = false,
  ...props
}: ButtonProps) {
  return (
    <UiButton className={cn(fullWidth && "w-full", className)} {...props}>
      {busyLabel === undefined ? (
        children
      ) : (
        <BusyLabel busy={busy} busyLabel={busyLabel}>
          {children}
        </BusyLabel>
      )}
    </UiButton>
  )
}
