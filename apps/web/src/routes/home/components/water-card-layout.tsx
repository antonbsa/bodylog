import type { ReactNode } from "react"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

/** The water card's frame: the glass on the left, the title row, total, pace and buttons on the right. The loaded, loading and error cards all fill it, so none moves what is below when another replaces it. */
export function WaterCardLayout({
  actions,
  className,
  glass,
  ideal,
  pace,
  title,
  total,
}: {
  actions: ReactNode
  className?: string
  glass: ReactNode
  ideal: ReactNode
  pace: ReactNode
  title: ReactNode
  total: ReactNode
}) {
  return (
    <Card
      className={cn("grid grid-cols-4 items-center gap-3 py-3", className)}
      data-slot="water-card"
    >
      <div className="flex items-center justify-center">{glass}</div>
      <div className="col-span-3 flex min-w-0 flex-col text-left">
        <div className="flex items-baseline justify-between gap-2">
          {title}
          {ideal}
        </div>
        {total}
        {pace}
        <div className="mt-2 flex gap-2">{actions}</div>
      </div>
    </Card>
  )
}
