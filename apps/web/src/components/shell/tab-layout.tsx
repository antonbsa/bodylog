import { Outlet, useLocation } from "react-router"

import { FailedChanges } from "@/components/shell/failed-changes"
import { TabBar } from "@/components/shell/tab-bar"
import { screenEnterClass } from "@/components/shell/screen-enter-class"
import { useTabScroll } from "@/hooks/use-tab-scroll"

export function TabLayout() {
  const { pathname } = useLocation()
  const { scrollProps, scrollToTop } = useTabScroll()

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* relative keeps absolute descendants, such as sr-only labels, scrolling here instead of stretching the document. */}
      <main
        className="relative min-h-0 flex-1 scrollbar-gutter-stable overflow-y-auto overscroll-contain"
        {...scrollProps}
      >
        <div className="mx-auto w-full max-w-form px-gutter pt-4 pb-8">
          <FailedChanges />
          {/* Keyed so the animation runs again on every screen. */}
          <div className={screenEnterClass} key={pathname}>
            <Outlet />
          </div>
        </div>
      </main>
      <TabBar onActiveTabClick={scrollToTop} />
    </div>
  )
}
