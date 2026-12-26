import * as React from "react"
import { Dialog as SheetPrimitive, Popover as PopoverPrimitive } from "radix-ui"

import {
  dialogContentClass,
  modalDescriptionClass,
  modalFooterClass,
  modalHeaderClass,
  modalOverlayClass,
  modalTitleClass,
  sheetOverlayClass,
} from "@/components/ui/dialog"
import { useIsWideScreen } from "@/hooks/use-is-wide-screen"
import { cn } from "@/lib/utils"

type SheetLayout = "sheet" | "popover" | "dialog"

const SheetOpenContext = React.createContext<boolean | undefined>(undefined)
const SheetLayoutContext = React.createContext<SheetLayout>("sheet")
const SheetTitleIdContext = React.createContext<string | undefined>(undefined)

/** A bottom sheet, the only side Weekilo uses (ADR 0051). With `wide`, wide screens show a popover on the trigger or a centered dialog instead (ADR 0074). */
function Sheet({
  open,
  wide = "sheet",
  ...props
}: Omit<React.ComponentProps<typeof SheetPrimitive.Root>, "modal"> & {
  /** What wide screens show. A popover needs a `SheetTrigger` and closes on choosing, since `SheetClose` isn't available in it. */
  wide?: SheetLayout
}) {
  const layout = useIsWideScreen() ? wide : "sheet"
  const titleId = React.useId()

  return (
    <SheetOpenContext value={open}>
      <SheetLayoutContext value={layout}>
        <SheetTitleIdContext value={titleId}>
          {layout === "popover" ? (
            // Modal, so a click outside only closes it and focus returns to the trigger.
            <PopoverPrimitive.Root modal open={open} {...props} />
          ) : (
            <SheetPrimitive.Root data-slot="sheet" open={open} {...props} />
          )}
        </SheetTitleIdContext>
      </SheetLayoutContext>
    </SheetOpenContext>
  )
}

function SheetTrigger({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Trigger>) {
  const Trigger =
    React.use(SheetLayoutContext) === "popover"
      ? PopoverPrimitive.Trigger
      : SheetPrimitive.Trigger

  return <Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Close>) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

type SheetContentProps = Pick<
  React.ComponentProps<"div">,
  "aria-describedby" | "children" | "className"
> & {
  /** Which side of the trigger a popover lines up with. */
  align?: React.ComponentProps<typeof PopoverPrimitive.Content>["align"]
}

function SheetContent({ align, className, ...props }: SheetContentProps) {
  const layout = React.use(SheetLayoutContext)
  const titleId = React.use(SheetTitleIdContext)
  // It stays mounted while it animates out, when a second tap or Enter would act again.
  const isInert = React.use(SheetOpenContext) === false

  if (layout === "popover") {
    return (
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align={align}
          aria-labelledby={titleId}
          className={cn(
            "z-50 grid max-h-(--radix-popover-content-available-height) w-dialog origin-(--radix-popover-content-transform-origin) gap-3 overflow-y-auto rounded-xl border border-border bg-popover p-3 text-sm text-popover-foreground shadow-xs duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            className,
          )}
          collisionPadding={16}
          data-layout={layout}
          data-slot="sheet-content"
          inert={isInert}
          sideOffset={4}
          {...props}
        />
      </PopoverPrimitive.Portal>
    )
  }

  return (
    <SheetPrimitive.Portal data-slot="sheet-portal">
      <SheetPrimitive.Overlay
        className={layout === "dialog" ? modalOverlayClass : sheetOverlayClass}
        data-slot="sheet-overlay"
      />
      <SheetPrimitive.Content
        className={cn(
          layout === "dialog"
            ? dialogContentClass
            : "fixed inset-x-0 bottom-0 z-50 mx-auto grid max-h-5/6 max-w-sheet gap-4 overflow-y-auto rounded-t-xl border border-border bg-popover px-4 pt-4 pb-sheet text-sm text-popover-foreground duration-200 outline-none data-open:animate-in data-open:slide-in-from-bottom-full data-closed:animate-out data-closed:slide-out-to-bottom-full",
          className,
        )}
        data-layout={layout}
        data-slot="sheet-content"
        inert={isInert}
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
  const layout = React.use(SheetLayoutContext)
  const titleId = React.use(SheetTitleIdContext)

  // Radix has no popover title, so the content points at this heading itself.
  if (layout === "popover") {
    return (
      <h2
        className={cn("px-3 pt-1 text-base font-semibold", className)}
        data-slot="sheet-title"
        id={titleId}
        {...props}
      />
    )
  }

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
