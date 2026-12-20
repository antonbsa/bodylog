import type { ReactNode } from "react"

/** Week range and record count; a fixed height keeps the title from moving when its skeleton is replaced. */
export function WeekTitle({ children }: { children: ReactNode }) {
  return (
    <div
      className="mt-4 mb-2 flex h-6 items-center justify-between text-sm font-semibold"
      data-slot="history-week-title"
    >
      {children}
    </div>
  )
}
