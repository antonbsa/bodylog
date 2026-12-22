import * as React from "react"
import { Dialog as SheetPrimitive } from "radix-ui"

import {
  modalDescriptionClass,
  modalFooterClass,
  modalHeaderClass,
  modalOverlayClass,
  modalTitleClass,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

const SheetOpenContext = React.createContext<boolean | undefined>(undefined)

/** A bottom sheet, the only side BodyLog uses (ADR 0051). */
function Sheet({
  open,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return (
    <SheetOpenContext value={open}>
      <SheetPrimitive.Root data-slot="sheet" open={open} {...props} />
    </SheetOpenContext>
  )
}

function SheetTrigger({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Trigger>) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Close>) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetContent({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content>) {
  const open = React.use(SheetOpenContext)

  return (
    <SheetPrimitive.Portal data-slot="sheet-portal">
      <SheetPrimitive.Overlay
        className={modalOverlayClass}
        data-slot="sheet-overlay"
      />
      <SheetPrimitive.Content
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 mx-auto grid max-h-5/6 max-w-sheet gap-4 overflow-y-auto rounded-t-xl border border-border bg-popover px-4 pt-4 pb-sheet text-sm text-popover-foreground duration-200 outline-none data-open:animate-in data-open:slide-in-from-bottom-full data-closed:animate-out data-closed:slide-out-to-bottom-full",
          className,
        )}
        data-slot="sheet-content"
        // The sheet stays mounted while it slides out, when a second tap or Enter would act again.
        inert={open === false}
        {...props}
      />
    </SheetPrimitive.Portal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(modalHeaderClass, className)}
      data-slot="sheet-header"
      {...props}
    />
  )
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(modalFooterClass, className)}
      data-slot="sheet-footer"
      {...props}
    />
  )
}

function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      className={cn(modalTitleClass, className)}
      data-slot="sheet-title"
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      className={cn(modalDescriptionClass, className)}
      data-slot="sheet-description"
      {...props}
    />
  )
}

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
}
