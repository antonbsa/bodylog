import * as React from "react"

import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

/** A labeled control: label, control, then an optional hint and error. */
function Field({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div className={cn("grid gap-2", className)} data-slot="field" {...props} />
  )
}

function FieldLabel(props: React.ComponentProps<typeof Label>) {
  return <Label data-slot="field-label" {...props} />
}

function FieldDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn("text-xs text-muted-foreground", className)}
      data-slot="field-description"
      {...props}
    />
  )
}

/** Holds one line even when empty, so an error never moves what is below it. */
function FieldError({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn("min-h-6 text-sm text-destructive", className)}
      data-slot="field-error"
      {...props}
    />
  )
}

export { Field, FieldDescription, FieldError, FieldLabel }
