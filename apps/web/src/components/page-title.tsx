import type { ReactNode } from "react"

import { useFocusOnMount } from "@/hooks/use-focus-on-mount"

type PageTitleProps = {
  children: ReactNode
}

/** Large page title; takes focus on mount so route changes land on the new screen for assistive tech. */
export function PageTitle({ children }: PageTitleProps) {
  const titleRef = useFocusOnMount<HTMLHeadingElement>()

  return (
    <h1
      className="mt-2 mb-4 text-3xl font-bold tracking-tight text-foreground outline-none"
      ref={titleRef}
      tabIndex={-1}
    >
      {children}
    </h1>
  )
}
