import { Outlet } from "react-router"

import { TabBar } from "./components/TabBar"

export function TabLayout() {
  return (
    <div className="flex min-h-0 flex-1 flex-col" data-migrated>
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-form px-gutter pt-4 pb-8">
          <Outlet />
        </div>
      </main>
      <TabBar />
    </div>
  )
}
