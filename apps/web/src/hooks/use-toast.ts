import { createContext, useContext } from "react"

export type ToastAction = { label: string; onAction: () => void }

export type ToastApi = {
  /** Auto-dismisses after a short delay; with an action it stays a little longer. */
  showSuccess: (message: string, action?: ToastAction) => void
  /** Stays until the user closes it. */
  showError: (message: string) => void
}

export const ToastContext = createContext<ToastApi | null>(null)

export function useToast(): ToastApi {
  const toast = useContext(ToastContext)

  if (!toast) {
    throw new Error("useToast must be used inside ToastProvider")
  }

  return toast
}
