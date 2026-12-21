import type { ReactNode } from "react"

import { Card } from "@/components/ui/card"

/** The water card's frame: the glass on the left, the title row, total, pace and buttons on the right. The loaded, loading and error cards all fill it, so none moves what is below when another replaces it. */
export function WaterCardLayout({
  actions,
  glass,
  ideal,
  pace,
  title,
  total,
}: {
  actions: ReactNode
  glass: ReactNode
  ideal: ReactNode
  pace: ReactNode
  title: ReactNode
  total: ReactNode
}) {
  return (
    <Card className="grid grid-cols-4 gap-3 py-3" data-slot="water-card">
      <div className="flex items-center justify-center">{glass}</div>
      <div className="col-span-3 flex min-w-0 flex-col gap-0.5 text-left">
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
