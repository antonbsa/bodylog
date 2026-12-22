import type { ComponentProps, ReactNode } from "react"

import { cn } from "@/lib/utils"

/** The title of a group: 16px above and 8px below on a screen, no margins inside a card. */
export function SectionTitle({
  inCard = false,
  note,
  ...props
}: Omit<ComponentProps<"h2">, "className"> & {
  inCard?: boolean
  /** Helper text under a screen's title. */
  note?: ReactNode
}) {
  return (
    <>
      <h2
        className={cn(
          "text-sm font-semibold text-muted-foreground",
          !inCard && (note ? "mt-4 mb-1" : "mt-4 mb-2"),
        )}
        {...props}
      />
      {note ? (
        <p className="mb-2 text-xs text-muted-foreground">{note}</p>
      ) : null}
    </>
  )
}
