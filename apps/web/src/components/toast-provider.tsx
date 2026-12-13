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
import { ToastContext, type ToastApi } from "@/hooks/use-toast"

const SUCCESS_DURATION_MS = 2600

/** An inverted pill: success auto-dismisses, failures stay until closed. */
const toastClass =
  "max-w-full rounded-full bg-foreground px-4 py-3 text-sm font-medium whitespace-nowrap text-background duration-200 animate-in fade-in-0 slide-in-from-bottom-2 motion-reduce:slide-in-from-bottom-0"

type Toast = { id: number; kind: "success" | "error"; message: string }

/** Renders one toast at a time; a new one replaces the current one. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null)
  const { t } = useLanguage()

  const show = useCallback((kind: Toast["kind"], message: string) => {
    setToast((current) => ({ id: (current?.id ?? 0) + 1, kind, message }))
  }, [])

  const api = useMemo<ToastApi>(
    () => ({
      showError: (message) => show("error", message),
      showSuccess: (message) => show("success", message),
    }),
    [show],
  )

  useEffect(() => {
    if (toast?.kind !== "success") {
      return
    }

    const timer = setTimeout(() => setToast(null), SUCCESS_DURATION_MS)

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
            <p className={toastClass} data-slot="toast" key={toast.id}>
              {toast.message}
            </p>
          ) : null}
        </div>
        {toast?.kind === "error" ? (
          <div
            className={cn(
              toastClass,
              "pointer-events-auto flex items-center gap-1 py-1 pr-2 whitespace-normal",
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
