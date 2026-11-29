import type { ReactNode } from "react"
import { Spinner } from "@radix-ui/themes"

/** A loading message with a decorative spinner; screen readers announce only the text. */
export function LoadingText({ children }: { children: ReactNode }) {
  return (
    <span className="loading-text">
      <Spinner aria-hidden="true" />
      {children}
    </span>
  )
}
