import { Outlet } from "react-router"

import { FailedChanges } from "@/components/shell/failed-changes"
import { TabBar } from "@/components/shell/tab-bar"
import { useTabScroll } from "@/hooks/use-tab-scroll"

export function TabLayout() {
  const { scrollProps, scrollToTop } = useTabScroll()

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <main
        className="min-h-0 flex-1 scrollbar-gutter-stable overflow-y-auto overscroll-contain"
        {...scrollProps}
      >
        <div className="mx-auto w-full max-w-form px-gutter pt-4 pb-8">
          <FailedChanges />
          <Outlet />
        </div>
      </main>
      <TabBar onActiveTabClick={scrollToTop} />
    </div>
  )
}
