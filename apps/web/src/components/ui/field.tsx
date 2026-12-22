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

/** A label with its helper text under it, for the rows where the two sit beside a control. */
function FieldHeading({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("flex min-w-0 flex-col gap-1", className)}
      data-slot="field-heading"
      {...props}
    />
  )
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

/** Takes no space while empty. */
function FieldError({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn("text-sm text-destructive empty:hidden", className)}
      data-slot="field-error"
      {...props}
    />
  )
}

export { Field, FieldDescription, FieldError, FieldHeading, FieldLabel }
