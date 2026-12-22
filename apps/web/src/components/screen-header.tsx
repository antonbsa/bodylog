import type { ReactElement, ReactNode } from "react"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

type ScreenHeaderProps = Omit<React.ComponentProps<"header">, "title"> & {
  /** What sits on the right: the submit action, or status badges. */
  action?: ReactNode
  cancel: ReactNode
  /** A full-screen page's header: it stays at the top, below the safe area. */
  sticky?: boolean
  /** The heading element, which takes the header's title style. */
  title: ReactElement
}

const sideClass = "flex min-w-fit flex-1 basis-0 items-center gap-2"

/**
 * Cancel, the title and an optional action in one row, with any `children` below it.
 * A `plain` button on a side is pulled out by its padding, so its label sits on the 16px inset.
 */
export function ScreenHeader({
  action,
  cancel,
  children,
  className,
  sticky = false,
  title,
  ...props
}: ScreenHeaderProps) {
  return (
    <header
      className={cn(
        "border-b border-border",
        sticky && "sticky top-0 z-10 bg-background pt-safe-top",
        className,
      )}
      {...props}
    >
      {/* The sides grow alike to center the title but never shrink below their labels, so only the title truncates. */}
      {/* `pt-safe-top` already holds the row's top padding. */}
      <div
        className={cn(
          "flex items-center gap-2 px-gutter",
          sticky ? "pb-1" : "py-1",
        )}
      >
        <div className={cn(sideClass, "[&>button]:-ml-3 [&>button]:px-3")}>
          {cancel}
        </div>
        <Slot.Root className="min-w-0 truncate text-base font-semibold text-foreground">
          {title}
        </Slot.Root>
        <div
          className={cn(
            sideClass,
            "justify-end [&>button]:-mr-3 [&>button]:px-3",
          )}
        >
          {action}
        </div>
      </div>
      {children}
    </header>
  )
}
