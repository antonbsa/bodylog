import * as React from "react"
import { Slot } from "radix-ui"

import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

/** A labeled control: label, control, then an optional hint and error. */
function Field({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div className={cn("grid gap-2", className)} data-slot="field" {...props} />
  )
}

/** A field as a row of a card (Entry, Goal): 8px between its content and the divider on each side. */
function FieldRow({
  asChild = false,
  className,
  ...props
}: React.ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div"

  return (
    <Comp
      className={cn(
        "grid py-2 not-first:border-t not-first:border-border",
        className,
      )}
      data-slot="field-row"
      {...props}
    />
  )
}

function FieldLabel({
  className,
  srOnly = false,
  ...props
}: React.ComponentProps<typeof Label> & {
  /** Keeps the label for screen readers only, when a title already shows it. */
  srOnly?: boolean
}) {
  return (
    <Label
      className={cn(srOnly && "sr-only", className)}
      data-slot="field-label"
      {...props}
    />
  )
}

/** A label with its helper text under it, for the rows where the two sit beside a control. */
function FieldHeading({
  asChild = false,
  className,
  ...props
}: React.ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div"

  return (
    <Comp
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

function FieldError({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn("text-sm text-destructive empty:hidden", className)}
      data-slot="field-error"
      {...props}
    />
  )
}

export {
  Field,
  FieldDescription,
  FieldError,
  FieldHeading,
  FieldLabel,
  FieldRow,
}
