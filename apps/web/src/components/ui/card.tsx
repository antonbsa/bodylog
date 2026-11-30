import * as React from "react"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

/** Horizontal padding only: rows inside own the vertical rhythm (the prototype's `.card.flush`); no border, the fill alone sets it off the page; `asChild` renders a landmark such as `section`. */
function Card({
  asChild = false,
  className,
  ...props
}: React.ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div"

  return (
    <Comp
      className={cn("rounded-xl bg-card px-4 text-card-foreground", className)}
      data-slot="card"
      {...props}
    />
  )
}

export { Card }
