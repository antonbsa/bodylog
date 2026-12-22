import { useRef, type ReactNode } from "react"

import { useKeyboardOpenFlag } from "@/hooks/use-keyboard-open-flag"

/** The bar fixed at the bottom of a full-screen page, holding its submit button; hidden while the iOS keyboard is open. */
export function ScreenFooter({ children }: { children: ReactNode }) {
  const footerRef = useRef<HTMLElement | null>(null)

  useKeyboardOpenFlag(footerRef)

  return (
    <footer
      className="fixed inset-x-0 bottom-0 z-10 mx-auto w-full max-w-form border-t border-border bg-background px-gutter pt-3 pb-safe-bottom data-keyboard-open:pointer-events-none data-keyboard-open:invisible"
      ref={footerRef}
    >
      {children}
    </footer>
  )
}
