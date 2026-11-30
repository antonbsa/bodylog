import * as React from "react"

import { inputClass } from "@/components/ui/input"
import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn("min-h-control py-3", inputClass, className)}
      data-slot="textarea"
      {...props}
    />
  )
}

export { Textarea }
