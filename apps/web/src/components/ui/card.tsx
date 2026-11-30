import * as React from "react"

import { cn } from "@/lib/utils"

/** Horizontal padding only: rows inside own the vertical rhythm (the prototype's `.card.flush`). */
function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card px-4 text-card-foreground",
        className,
      )}
      data-slot="card"
      {...props}
    />
  )
}

export { Card }
