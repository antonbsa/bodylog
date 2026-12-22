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

const SUCCESS_DURATION_MS = 2600
const ACTION_DURATION_MS = 5000

/** An inverted pill: success auto-dismisses, failures stay until closed. */
const toastClass =
  "max-w-full rounded-full bg-foreground px-4 py-3 text-center text-sm font-medium text-balance text-background duration-200 animate-in fade-in-0 slide-in-from-bottom-2 motion-reduce:slide-in-from-bottom-0"

type Toast = {
  action?: ToastAction
  id: number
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
        kind,
        message,
      }))
    },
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
    if (toast?.kind !== "success") {
      return
    }

    const timer = setTimeout(
      () => setToast(null),
      toast.action ? ACTION_DURATION_MS : SUCCESS_DURATION_MS,
    )

    return () => clearTimeout(timer)
  }, [toast])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-above-bars z-30 flex flex-col items-center px-4"
        data-slot="toast-region"
      >
        {/* The status region stays mounted so screen readers pick up its updates. */}
        <div role="status">
          {toast?.kind === "success" ? (
            toast.action ? (
              <div
                className={cn(
                  toastClass,
                  "pointer-events-auto flex items-center gap-1 py-1 pr-2 text-left",
                )}
                data-slot="toast"
                key={toast.id}
              >
                <p className="py-2">{toast.message}</p>
                <button
                  className="min-h-tap flex-none rounded-full px-3 text-sm font-bold outline-none focus-visible:ring-3 focus-visible:ring-background/50"
                  onClick={() => {
                    toast.action?.onAction()
                    setToast(null)
                  }}
                  type="button"
                >
                  {toast.action.label}
                </button>
              </div>
            ) : (
              <p className={toastClass} data-slot="toast" key={toast.id}>
                {toast.message}
              </p>
            )
          ) : null}
        </div>
        {toast?.kind === "error" ? (
          <div
            className={cn(
              toastClass,
              "pointer-events-auto flex items-center gap-1 py-1 pr-2 text-left",
            )}
            data-slot="toast"
            key={toast.id}
            role="alert"
          >
            <p className="py-2">{toast.message}</p>
            <button
              aria-label={t("common.close")}
              className="grid size-tap flex-none place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-background/50"
              onClick={() => setToast(null)}
              type="button"
            >
              <X aria-hidden="true" size={20} weight="bold" />
            </button>
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  )
}
