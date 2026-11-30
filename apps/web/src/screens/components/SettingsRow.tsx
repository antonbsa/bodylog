import type { ReactNode } from "react"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

/** A 48px row: label (with an optional note under it) on the left, value or control on the right. */
export const settingsRowClass =
  "flex min-h-control w-full items-center justify-between gap-3 rounded-none py-2 text-left text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset disabled:text-muted-foreground"

/** A group title (16px above, 8px below) and its card of rows. */
export function SettingsSection({
  children,
  className,
  id,
  title,
}: {
  children: ReactNode
  className?: string
  id: string
  title: string
}) {
  return (
    <>
      <h2
        className="mt-4 mb-2 text-sm font-semibold text-muted-foreground"
        id={id}
      >
        {title}
      </h2>
      <Card
        aria-labelledby={id}
        className={cn("divide-y divide-border", className)}
        role="region"
      >
        {children}
      </Card>
    </>
  )
}

/** A row label with an optional 12px note under it. */
export function SettingsRowText({
  children,
  note,
}: {
  children: ReactNode
  note?: ReactNode
}) {
  return (
    <span className="grid min-w-0 gap-1">
      <span>{children}</span>
      {note ? (
        <span className="text-xs text-muted-foreground">{note}</span>
      ) : null}
    </span>
  )
}
