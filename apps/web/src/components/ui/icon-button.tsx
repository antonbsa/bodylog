import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

/** A 44px button holding only a 20px icon; `inverted` is for the toast's dark fill. */
const iconButtonVariants = cva(
  "grid size-tap shrink-0 place-items-center transition-colors outline-none focus-visible:ring-3 disabled:opacity-30 [&_svg]:size-icon",
  {
    variants: {
      variant: {
        plain:
          "rounded-md text-muted-foreground hover:text-foreground not-disabled:active:bg-muted not-disabled:active:text-foreground focus-visible:ring-ring/50",
        outline:
          "rounded-full border border-border bg-card text-foreground not-disabled:active:bg-muted focus-visible:ring-ring/50",
        filled:
          "rounded-full bg-muted text-foreground not-disabled:active:bg-border focus-visible:ring-ring/50",
        inverted:
          "rounded-full active:bg-background/20 focus-visible:ring-background/50",
      },
    },
    defaultVariants: {
      variant: "plain",
    },
  },
)

function IconButton({
  asChild = false,
  className,
  variant,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof iconButtonVariants> & {
    "aria-label": string
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      className={cn(iconButtonVariants({ variant }), className)}
      data-slot="icon-button"
      type={asChild ? undefined : "button"}
      {...props}
    />
  )
}

export { IconButton }
