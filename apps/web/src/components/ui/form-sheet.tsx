import * as React from "react"
import { Dialog as SheetPrimitive } from "radix-ui"

import { Button as BusyButton } from "@/components/busy-button"
import { Button } from "@/components/ui/button"
import {
  dialogContentClass,
  modalFooterClass,
  modalHeaderClass,
  modalOverlayClass,
  modalTitleClass,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { useMediaQuery } from "@/hooks/use-media-query"
import { useUnsavedEditsFlag } from "@/hooks/use-unsaved-edits-flag"
import { focusWithoutPan, isTextField } from "@/lib/text-field"
import { cn } from "@/lib/utils"

/** Touch screens bring up an on-screen keyboard, which a centered dialog fights on iOS; a mouse and keyboard keep the dialog. */
const SHEET_QUERY = "(pointer: coarse)"

/** A finger that travels further than this is scrolling, not tapping. */
const TAP_SLOP_PX = 10

const SheetLayoutContext = React.createContext(true)
const SheetOpenContext = React.createContext(true)

/**
 * A short form with text fields. On a touch screen it is an iOS form sheet: nearly full height, Cancel and the submit action in the header, fields at the top.
 * Nothing in the sheet follows the phone keyboard: the fields and the action stay above where the keyboard opens, so it never has to move. Elsewhere it is a centered dialog with stacked actions.
 */
function FormSheet({
  open,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Root> & { open: boolean }) {
  const isSheet = useMediaQuery(SHEET_QUERY)

  return (
    <SheetLayoutContext value={isSheet}>
      <SheetOpenContext value={open}>
        <SheetPrimitive.Root data-slot="form-sheet" open={open} {...props} />
      </SheetOpenContext>
    </SheetLayoutContext>
  )
}

/** iOS draws the caret where the field is when focused and doesn't move it with the sliding sheet, so it stays hidden until the slide ends. */
function hideCaretWhileSliding(field: HTMLElement, sheet: HTMLElement) {
  const { caretColor } = field.style

  field.style.caretColor = "transparent"
  sheet.addEventListener("animationend", function restore(event) {
    if (event.target === sheet) {
      sheet.removeEventListener("animationend", restore)
      field.style.caretColor = caretColor
    }
  })
}

/** Opens with its first text field focused, unless `onOpenAutoFocus` prevents it. */
function FormSheetContent({
  className,
  onOpenAutoFocus,
  style,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content>) {
  const isOpen = React.use(SheetOpenContext)
  const isSheet = React.use(SheetLayoutContext)

  // Open counts as unsaved even before typing: a new API token shown here can't be read again.
  useUnsavedEditsFlag(isOpen)

  const touchStart = React.useRef({ x: 0, y: 0 })

  function handleTouchStart(event: React.TouchEvent) {
    const { clientX, clientY } = event.changedTouches[0]

    touchStart.current = { x: clientX, y: clientY }
  }

  // A native tap lets iOS pan the whole page to the field, which pushes the header off the screen.
  function handleTouchEnd(event: React.TouchEvent) {
    const field = event.target
    const { clientX, clientY } = event.changedTouches[0]
    const travel = Math.hypot(
      clientX - touchStart.current.x,
      clientY - touchStart.current.y,
    )

    // A focused field keeps the native tap, which places the caret.
    if (
      !isSheet ||
      !event.cancelable ||
      travel > TAP_SLOP_PX ||
      !isTextField(field) ||
      field.matches(":read-only") ||
      field === document.activeElement
    ) {
      return
    }

    event.preventDefault()
    focusWithoutPan(field)

    // Focus from script can leave the caret at the start.
    if (field instanceof HTMLInputElement && field.selectionStart !== null) {
      field.setSelectionRange(field.value.length, field.value.length)
    }
  }

  function handleOpenAutoFocus(event: Event) {
    onOpenAutoFocus?.(event)

    const content = event.currentTarget

    if (event.defaultPrevented || !(content instanceof HTMLElement)) {
      return
    }

    const field = Array.from(
      content.querySelectorAll(
        "input:not(:disabled, [readonly]), textarea:not(:disabled, [readonly])",
      ),
    ).find(isTextField)

    if (!field) {
      return
    }

    event.preventDefault()

    if (isSheet) {
      focusWithoutPan(field)
      hideCaretWhileSliding(field, content)
    } else {
      field.focus()
    }
  }

  return (
    <SheetPrimitive.Portal data-slot="form-sheet-portal">
      <SheetPrimitive.Overlay
        className={modalOverlayClass}
        data-slot="form-sheet-overlay"
      />
      <SheetPrimitive.Content
        className={cn(
          isSheet
            ? "fixed inset-x-0 bottom-0 z-50 mx-auto flex max-w-sheet flex-col rounded-t-xl border border-border bg-popover text-sm text-popover-foreground duration-200 outline-none data-open:animate-in data-open:slide-in-from-bottom-full data-closed:animate-out data-closed:slide-out-to-bottom-full"
            : dialogContentClass,
          className,
        )}
        data-layout={isSheet ? "sheet" : "dialog"}
        data-slot="form-sheet-content"
        // The form stays mounted while it slides out, when a second tap or Enter would submit it again.
        inert={!isOpen}
        onOpenAutoFocus={handleOpenAutoFocus}
        onTouchEnd={handleTouchEnd}
        onTouchStart={handleTouchStart}
        // A strip of the page shows above the sheet, so it reads as a layer that Cancel or the scrim dismisses.
        style={
          isSheet
            ? { top: "calc(env(safe-area-inset-top, 0px) + 0.75rem)", ...style }
            : style
        }
        {...props}
      />
    </SheetPrimitive.Portal>
  )
}

/** Wraps the layout, so the submit action belongs to the form. */
function FormSheetForm({ className, ...props }: React.ComponentProps<"form">) {
  const isSheet = React.use(SheetLayoutContext)

  return (
    <form
      className={cn(
        isSheet ? "flex min-h-0 flex-1 flex-col" : "grid gap-4",
        className,
      )}
      data-slot="form-sheet-form"
      noValidate
      {...props}
    />
  )
}

type FormSheetLayoutProps = {
  /** The main action: a `FormSheetSubmit`, or a primary `FormSheetClose` once nothing is left to submit. */
  action: React.ReactNode
  /** A `FormSheetClose` that discards the form. */
  cancel?: React.ReactNode
  children: React.ReactNode
  /** For the fields' container, a grid with no gap since each field reserves its own error line. */
  className?: string
  /** A secondary action such as Delete: below the fields in the sheet, last among the dialog's actions. */
  extraAction?: React.ReactNode
  title: React.ReactNode
}

/** The sheet's header (Cancel, title, action) over the fields, or the dialog's title, fields and stacked actions. */
function FormSheetLayout({
  action,
  cancel,
  children,
  className,
  extraAction,
  title,
}: FormSheetLayoutProps) {
  const isSheet = React.use(SheetLayoutContext)

  if (!isSheet) {
    return (
      <>
        <div className={modalHeaderClass} data-slot="form-sheet-header">
          <SheetPrimitive.Title className={modalTitleClass}>
            {title}
          </SheetPrimitive.Title>
        </div>
        <div className={cn("grid", className)} data-slot="form-sheet-body">
          {children}
        </div>
        <div className={modalFooterClass} data-slot="form-sheet-footer">
          {cancel}
          {action}
          {extraAction}
        </div>
      </>
    )
  }

  return (
    <>
      {/* The sides grow alike to center the title but never shrink below their labels, so only the title truncates. */}
      <header
        className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-3"
        data-slot="form-sheet-header"
      >
        <div className="flex min-w-fit flex-1 basis-0 justify-start">
          {cancel}
        </div>
        <SheetPrimitive.Title className="min-w-0 truncate text-base font-semibold text-foreground">
          {title}
        </SheetPrimitive.Title>
        <div className="flex min-w-fit flex-1 basis-0 justify-end">
          {action}
        </div>
      </header>
      <div
        className={cn(
          "grid min-h-0 flex-1 content-start overflow-y-auto px-6 pt-6 pb-sheet",
          className,
        )}
        data-slot="form-sheet-body"
      >
        {children}
        {extraAction ? <div className="grid pt-2">{extraAction}</div> : null}
      </div>
    </>
  )
}

/** Closes without saving: Cancel, or with `primary` the Done that ends a form with nothing left to submit. */
function FormSheetClose({
  className,
  primary = false,
  ...props
}: React.ComponentProps<typeof Button> & { primary?: boolean }) {
  const isSheet = React.use(SheetLayoutContext)

  return (
    <SheetPrimitive.Close asChild>
      <Button
        className={cn(
          isSheet && "px-3",
          isSheet && primary && "font-semibold",
          className,
        )}
        type="button"
        variant={isSheet ? "plain" : primary ? "primary" : "secondary"}
        {...props}
      />
    </SheetPrimitive.Close>
  )
}

/** The submit action; in the sheet header a spinner stands in for its label while busy, so the header keeps its width for the title. */
function FormSheetSubmit({
  busy,
  busyLabel,
  children,
  className,
  ...props
}: React.ComponentProps<typeof Button> & { busy: boolean; busyLabel: string }) {
  const isSheet = React.use(SheetLayoutContext)

  if (!isSheet) {
    return (
      <BusyButton
        busy={busy}
        busyLabel={busyLabel}
        className={className}
        type="submit"
        {...props}
      >
        {children}
      </BusyButton>
    )
  }

  return (
    <Button
      className={cn("px-3 font-semibold", className)}
      type="submit"
      variant="plain"
      {...props}
    >
      <span className="inline-grid place-items-center">
        <span className={cn("col-start-1 row-start-1", busy && "invisible")}>
          {children}
        </span>
        {busy ? (
          <>
            <Spinner className="col-start-1 row-start-1" />
            <span className="sr-only">{busyLabel}</span>
          </>
        ) : null}
      </span>
    </Button>
  )
}

export {
  FormSheet,
  FormSheetClose,
  FormSheetContent,
  FormSheetForm,
  FormSheetLayout,
  FormSheetSubmit,
}
