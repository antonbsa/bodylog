import { useEffect, useId } from "react"

import { setUnsavedEdits } from "@/lib/deploy-reload"

/** Tells the app a form has unsaved edits while `hasEdits` holds, which holds back a reload for a new deploy. */
export function useUnsavedEditsFlag(hasEdits: boolean) {
  const id = useId()

  useEffect(() => {
    setUnsavedEdits(id, hasEdits)

    return () => setUnsavedEdits(id, false)
  }, [hasEdits, id])
}
