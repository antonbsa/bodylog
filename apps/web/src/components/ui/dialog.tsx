import * as React from "react"
import { Dialog as DialogPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

/** Shared by Dialog, AlertDialog and Sheet, so every modal layer has one overlay, title and description style (ADR 0051). */
export const modalOverlayClass =
  "fixed inset-0 z-50 bg-overlay duration-100 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0"
/** Darkens the page at the pace of the sheet sliding over it. */
export const sheetOverlayClass = cn(modalOverlayClass, "duration-200")
export const modalTitleClass = "text-xl font-semibold text-foreground"
export const modalDescriptionClass = "text-sm text-muted-foreground"
/** Actions stack full width with the safe one first; a caller only supplies the buttons in that order. */
export const modalFooterClass = "flex flex-col gap-2 pt-2 [&>*]:w-full"
export const modalHeaderClass = "flex flex-col gap-2"
export const dialogContentClass =
  "fixed inset-x-4 top-1/2 z-50 mx-auto grid max-h-5/6 max-w-dialog -translate-y-1/2 gap-4 overflow-y-auto rounded-xl border border-border bg-popover p-6 text-sm text-popover-foreground duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogContent({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal data-slot="dialog-portal">
      <DialogPrimitive.Overlay
        className={modalOverlayClass}
        data-slot="dialog-overlay"
      />
      <DialogPrimitive.Content
        className={cn(dialogContentClass, className)}
        data-slot="dialog-content"
        {...props}
      />
    </DialogPrimitive.Portal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(modalHeaderClass, className)}
      data-slot="dialog-header"
      {...props}
    />
  )
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(modalFooterClass, className)}
      data-slot="dialog-footer"
      {...props}
    />
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      className={cn(modalTitleClass, className)}
      data-slot="dialog-title"
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      className={cn(modalDescriptionClass, className)}
      data-slot="dialog-description"
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
}
