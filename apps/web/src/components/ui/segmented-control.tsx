import * as React from "react"
import { RadioGroup as RadioGroupPrimitive } from "radix-ui"

import { SegmentIndicator } from "@/components/ui/segment-indicator"
import { cn } from "@/lib/utils"

/** A segmented choice: one radio per option, arrows move the selection. */
function SegmentedControl({
  children,
  className,
  indicatorClass,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Root> & {
  indicatorClass?: string
}) {
  return (
    <RadioGroupPrimitive.Root
      className={cn("relative flex gap-1 rounded-lg bg-muted p-1", className)}
      data-slot="segmented-control"
      {...props}
    >
      <SegmentIndicator className={indicatorClass} />
      {children}
    </RadioGroupPrimitive.Root>
  )
}

function SegmentedControlItem({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      className={cn(
        "relative min-h-tap flex-1 rounded-md px-1 text-base font-medium text-muted-foreground transition-colors duration-200 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:text-foreground",
        className,
      )}
      data-slot="segmented-control-item"
      {...props}
    />
  )
}

export { SegmentedControl, SegmentedControlItem }
