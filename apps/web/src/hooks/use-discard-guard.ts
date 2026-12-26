import { useCallback, useRef } from "react"
import { useBlocker } from "react-router"

/**
 * Holds any in-app navigation, browser history included, while a form has unsaved edits, until the user confirms discarding them.
 * It can't hold a Back that leaves the app, which unloads the document.
 */
export function useDiscardGuard(hasUnsavedEdits: boolean) {
  const isDoneRef = useRef(false)
  const blocker = useBlocker(
    useCallback(() => hasUnsavedEdits && !isDoneRef.current, [hasUnsavedEdits]),
  )

  return {
    dialogProps: {
      onConfirm: () => blocker.proceed?.(),
      onOpenChange: (open: boolean) => {
        if (!open) {
          blocker.reset?.()
        }
      },
      open: blocker.state === "blocked",
    },
    /** Lets a finished save or delete leave, since a fast offline write can end before its pending state renders. */
    release: () => {
      isDoneRef.current = true
    },
  }
}
