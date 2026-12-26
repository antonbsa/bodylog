import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { X } from "@phosphor-icons/react/dist/csr/X"

import { cn } from "@/lib/utils"
import { useLanguage } from "@/hooks/use-language"
import {
  ToastContext,
  type ToastAction,
  type ToastApi,
} from "@/hooks/use-toast"
import { IconButton } from "@/components/ui/icon-button"

const SUCCESS_DURATION_MS = 2600
const ACTION_DURATION_MS = 5000

/** An inverted pill: success auto-dismisses, failures stay until closed. */
const toastClass =
  "max-w-full rounded-full bg-foreground px-4 py-3 text-center text-sm font-medium text-balance text-background"

const enterClass =
  "duration-200 animate-in fade-in-0 slide-in-from-bottom-2 motion-reduce:slide-in-from-bottom-0"
const leaveClass =
  "duration-150 animate-out fade-out-0 fill-mode-forwards slide-out-to-bottom-2 motion-reduce:slide-out-to-bottom-0"

type Toast = {
  action?: ToastAction
  id: number
  /** Fading out; removed when the animation ends. */
  isLeaving: boolean
  kind: "success" | "error"
  message: string
}

/** Renders one toast at a time; a new one replaces the current one. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null)
  const { t } = useLanguage()

  const show = useCallback(
    (kind: Toast["kind"], message: string, action?: ToastAction) => {
      setToast((current) => ({
        action,
        id: (current?.id ?? 0) + 1,
        isLeaving: false,
        kind,
        message,
      }))
    },
    [],
  )

  const dismiss = useCallback(
    () => setToast((current) => current && { ...current, isLeaving: true }),
    [],
  )

  const api = useMemo<ToastApi>(
    () => ({
      showError: (message) => show("error", message),
      showSuccess: (message, action) => show("success", message, action),
    }),
    [show],
  )

  useEffect(() => {
    if (toast?.kind !== "success" || toast.isLeaving) {
      return
    }

    const timer = setTimeout(
      dismiss,
      toast.action ? ACTION_DURATION_MS : SUCCESS_DURATION_MS,
    )

    return () => clearTimeout(timer)
  }, [dismiss, toast])

  const pillProps = {
    "data-slot": "toast",
    // A second tap on Undo while it fades would act again.
    inert: toast?.isLeaving,
    onAnimationEnd: () =>
      setToast((current) => (current?.isLeaving ? null : current)),
  }
  const pillClass = cn(toastClass, toast?.isLeaving ? leaveClass : enterClass)

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed right-0 bottom-above-bars left-beside-sidebar z-30 flex flex-col items-center px-4"
        data-slot="toast-region"
      >
        {/* The status region stays mounted so screen readers pick up its updates. */}
        <div role="status">
          {toast?.kind === "success" ? (
            toast.action ? (
              <div
                className={cn(
                  pillClass,
                  "pointer-events-auto flex items-center gap-1 py-1 pr-2 text-left",
                )}
                key={toast.id}
                {...pillProps}
              >
                <p className="py-2">{toast.message}</p>
                <button
                  className="min-h-tap flex-none rounded-full px-3 text-sm font-bold transition-opacity outline-none active:opacity-60 focus-visible:ring-3 focus-visible:ring-background/50"
                  onClick={() => {
                    toast.action?.onAction()
                    dismiss()
                  }}
                  type="button"
                >
                  {toast.action.label}
                </button>
              </div>
            ) : (
              <p className={pillClass} key={toast.id} {...pillProps}>
                {toast.message}
              </p>
            )
          ) : null}
        </div>
        {toast?.kind === "error" ? (
          <div
            className={cn(
              pillClass,
              "pointer-events-auto flex items-center gap-1 py-1 pr-2 text-left",
            )}
            key={toast.id}
            role="alert"
            {...pillProps}
          >
            <p className="py-2">{toast.message}</p>
            <IconButton
              aria-label={t("common.close")}
              onClick={dismiss}
              variant="inverted"
            >
              <X aria-hidden="true" weight="bold" />
            </IconButton>
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  )
}
