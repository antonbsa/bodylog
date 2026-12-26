import { Outlet, useLocation } from "react-router"

import { FailedChanges } from "@/components/shell/failed-changes"
import { Sidebar } from "@/components/shell/sidebar"
import { TabBar } from "@/components/shell/tab-bar"
import { screenEnterClass } from "@/components/shell/screen-enter-class"
import { useIsWideScreen } from "@/hooks/use-is-wide-screen"
import { useTabScroll } from "@/hooks/use-tab-scroll"
import { cn } from "@/lib/utils"

export function TabLayout() {
  const { pathname } = useLocation()
  const isWide = useIsWideScreen()
  const { scrollProps, scrollToTop } = useTabScroll()

  return (
    <div className={cn("flex min-h-0 flex-1", !isWide && "flex-col")}>
      {/* The bars sit around `main` so crossing the width limit keeps it mounted, with whatever its screen holds. */}
      {isWide ? <Sidebar onActiveItemClick={scrollToTop} /> : null}
      {/* relative keeps absolute descendants, such as sr-only labels, scrolling here instead of stretching the document. */}
      <main
        className="relative min-h-0 min-w-0 flex-1 scrollbar-gutter-stable overflow-y-auto overscroll-contain"
        {...scrollProps}
      >
        <div
          className={cn(
            "max-w-form px-gutter pt-4 pb-8",
            // Settings and the forms keep the phone's column; a screen marks the content that needs the room.
            isWide
              ? "ml-4 has-data-[width=full]:max-w-content"
              : "mx-auto w-full",
          )}
        >
          <FailedChanges />
          {/* Keyed so the animation runs again on every screen. */}
          <div className={screenEnterClass} key={pathname}>
            <Outlet />
          </div>
        </div>
      </main>
      {isWide ? null : <TabBar onActiveTabClick={scrollToTop} />}
    </div>
  )
}
