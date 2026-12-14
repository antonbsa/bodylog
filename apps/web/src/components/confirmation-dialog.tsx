import { useLayoutEffect, useRef, type ReactNode } from "react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/busy-button"
import { useLanguage } from "@/hooks/use-language"

type ConfirmationDialogVariant = "primary" | "secondary" | "danger"

type ConfirmationDialogProps = {
  cancelLabel?: string
  confirmLabel: string
  confirmVariant?: ConfirmationDialogVariant
  confirmingLabel?: string
  description: string
  isConfirming?: boolean
  onConfirm: () => void
  onOpenChange: (open: boolean) => void
  open: boolean
  title: ReactNode
}

export function ConfirmationDialog({
  cancelLabel,
  confirmLabel,
  confirmVariant = "danger",
  confirmingLabel,
  description,
  isConfirming = false,
  onConfirm,
  onOpenChange,
  open,
  title,
}: ConfirmationDialogProps) {
  const { t } = useLanguage()
  const openerRef = useRef<HTMLElement | null>(null)

  // The dialog is opened from state, not a Trigger, so Radix has no element to
  // return focus to; remember the opener before the dialog moves focus.
  useLayoutEffect(() => {
    if (open && document.activeElement instanceof HTMLElement) {
      openerRef.current = document.activeElement
    }
  }, [open])

  return (
    <AlertDialog onOpenChange={onOpenChange} open={open}>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          openerRef.current?.focus()
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel asChild>
            <Button disabled={isConfirming} type="button" variant="secondary">
              {cancelLabel ?? t("common.cancel")}
            </Button>
          </AlertDialogCancel>
          <AlertDialogAction asChild>
            <Button
              busy={isConfirming}
              busyLabel={confirmingLabel}
              disabled={isConfirming}
              onClick={(event) => {
                event.preventDefault()
                onConfirm()
              }}
              type="button"
              variant={confirmVariant}
            >
              {confirmLabel}
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
