import { Outlet } from "react-router"

import { SyncStatus } from "@/components/shell/sync-status"
import { TabBar } from "@/components/shell/tab-bar"

export function TabLayout() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <main className="min-h-0 flex-1 scrollbar-gutter-stable overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-form px-gutter pt-4 pb-8">
          <SyncStatus />
          <Outlet />
        </div>
      </main>
      <TabBar />
    </div>
  )
}
