import type { ReactNode } from "react"

import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { cn } from "@/lib/utils"

/** Part of a form that opens and closes by height as the form changes; `divided` draws the line that separates it from the row above. */
export function Reveal({
  children,
  divided = false,
  open,
}: {
  children: ReactNode
  divided?: boolean
  open: boolean
}) {
  return (
    <Collapsible open={open}>
      {/* The side inset keeps the clipped overflow from cutting focus rings. */}
      <CollapsibleContent className="-mx-1 px-1">
        <div className={cn(divided && "border-t border-border")}>
          {children}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
