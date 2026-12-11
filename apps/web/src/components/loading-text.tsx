import type { ReactNode } from "react"

import { Spinner } from "@/components/ui/spinner"

/** A loading message with a decorative spinner; screen readers announce only the text. */
export function LoadingText({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Spinner />
      {children}
    </span>
  )
}
