import { useCallback, useEffect, useRef, useState } from "react"

const COPIED_FEEDBACK_MS = 2500
// Keep in agreement with the `duration-300` opacity transition on the copy message (CopyStatus).
const COPIED_FADE_MS = 300

/** Copies text to the clipboard and tracks the feedback: "copied" fades out after a few seconds, "failed" stays until the next copy or `reset`. */
export function useCopyFeedback() {
  const [copyStatus, setCopyStatus] = useState<"copied" | "failed" | null>(null)
  const [isFading, setIsFading] = useState(false)
  const timeout = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timeout.current), [])

  /** Resolves to whether the copy succeeded, for callers that report it some other way than the status. */
  const copy = useCallback((text: string) => {
    window.clearTimeout(timeout.current)

    // Can fail (e.g. Safari drops the click's activation), so callers keep a manual way to copy.
    return Promise.resolve()
      .then(() => navigator.clipboard.writeText(text))
      .then(
        () => {
          setCopyStatus("copied")
          setIsFading(false)
          timeout.current = window.setTimeout(() => {
            setIsFading(true)
            // Cleared after the fade so a later copy changes the text and is announced again.
            timeout.current = window.setTimeout(() => {
              setCopyStatus(null)
              setIsFading(false)
            }, COPIED_FADE_MS)
          }, COPIED_FEEDBACK_MS)

          return true
        },
        () => {
          setCopyStatus("failed")
          setIsFading(false)

          return false
        },
      )
  }, [])

  const reset = useCallback(() => {
    window.clearTimeout(timeout.current)
    setCopyStatus(null)
    setIsFading(false)
  }, [])

  return {
    copy,
    copyStatus,
    isFading,
    /** True from a successful copy until the fade starts, for an icon that turns into a check. */
    isJustCopied: copyStatus === "copied" && !isFading,
    reset,
  }
}
