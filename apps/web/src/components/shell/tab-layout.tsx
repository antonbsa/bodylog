import { useLayoutEffect, useRef } from "react"
import { Outlet, useLocation } from "react-router"

import { FailedChanges } from "@/components/shell/failed-changes"
import { TabBar } from "@/components/shell/tab-bar"

export function TabLayout() {
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)

  // Every tab screen scrolls in this same element, so without a reset a new screen opens at the last one's position.
  useLayoutEffect(() => {
    mainRef.current?.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <main
        className="min-h-0 flex-1 scrollbar-gutter-stable overflow-y-auto overscroll-contain"
        ref={mainRef}
      >
        <div className="mx-auto w-full max-w-form px-gutter pt-4 pb-8">
          <FailedChanges />
          <Outlet />
        </div>
      </main>
      <TabBar />
    </div>
  )
}
