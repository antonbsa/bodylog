import * as React from "react"
import { RadioGroup as RadioGroupPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

/** A segmented choice: one radio per option, arrows move the selection. */
function SegmentedControl({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      className={cn("flex gap-1 rounded-lg bg-muted p-1", className)}
      data-slot="segmented-control"
      {...props}
    />
  )
}

function SegmentedControlItem({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      className={cn(
        "min-h-tap flex-1 rounded-md px-1 text-base font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:bg-segment-on data-checked:text-foreground data-checked:shadow-xs dark:data-checked:shadow-none",
        className,
      )}
      data-slot="segmented-control-item"
      {...props}
    />
  )
}

export { SegmentedControl, SegmentedControlItem }
