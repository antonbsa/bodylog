import { PencilSimple } from "@phosphor-icons/react/dist/csr/PencilSimple"
import { Plus } from "@phosphor-icons/react/dist/csr/Plus"
import { Link, useLocation } from "react-router"

import { BrandMark } from "@/components/brand-mark"
import { DESTINATIONS, useTodayEntry } from "@/components/shell/destinations"
import { SyncStatus } from "@/components/shell/sync-strip"
import { Button } from "@/components/ui/button"
import { useLanguage } from "@/hooks/use-language"
import { useTabNavigate } from "@/hooks/use-tab-navigate"

/** Home absorbs Trends on wide screens, where `/trends` opens it. */
const WIDE_DESTINATIONS = DESTINATIONS.filter(({ to }) => to !== "/trends")

/** Whether a screen, or a subscreen of it, is the one shown. */
function isShown(path: string, pathname: string): boolean {
  return path === "/"
    ? pathname === "/" || pathname === "/trends"
    : pathname === path || pathname.startsWith(`${path}/`)
}

/** The navigation of wide screens, in place of the tab bar (ADR 0074). */
export function Sidebar({
  onActiveItemClick,
}: {
  onActiveItemClick: () => void
}) {
  const { t } = useLanguage()
  const { originState, replace } = useTabNavigate()
  const { pathname } = useLocation()
  const { hasRecord, to } = useTodayEntry()

  return (
    <div
      className="flex w-sidebar flex-none flex-col gap-4 overflow-y-auto border-r border-border px-3 pt-4 pb-safe-bottom"
      data-slot="sidebar"
    >
      <Link
        className="flex min-h-tap items-center gap-2 rounded-md px-3 text-xl font-bold tracking-tight outline-none select-none touch-callout-none focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-muted"
        onClick={pathname === "/" ? onActiveItemClick : undefined}
        replace={replace || pathname === "/"}
        to="/"
      >
        <BrandMark className="size-6 shrink-0 text-primary" />
        Weekilo
      </Link>
      <Button asChild variant={hasRecord ? "secondary" : "primary"}>
        <Link replace={replace} state={originState} to={to}>
          {hasRecord ? (
            <PencilSimple aria-hidden="true" size={18} weight="bold" />
          ) : (
            <Plus aria-hidden="true" size={18} weight="bold" />
          )}
          {t(hasRecord ? "nav.editToday" : "common.logToday")}
        </Link>
      </Button>
      <nav aria-label={t("nav.main")} className="grid gap-1">
        {WIDE_DESTINATIONS.map(({ icon: Icon, label, to: path }) => {
          // On a subscreen the item still navigates.
          const isCurrentScreen = pathname === path

          return (
            <Link
              aria-current={isShown(path, pathname) ? "page" : undefined}
              className="flex min-h-tap items-center gap-3 rounded-md px-3 text-base font-medium text-muted-foreground transition-colors outline-none select-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-muted aria-[current=page]:bg-muted aria-[current=page]:font-semibold aria-[current=page]:text-primary"
              key={path}
              onClick={isCurrentScreen ? onActiveItemClick : undefined}
              // Clicking the current screen would otherwise stack a copy of it.
              replace={replace || isCurrentScreen}
              to={path}
            >
              <Icon aria-hidden="true" size={20} />
              {t(label)}
            </Link>
          )
        })}
      </nav>
      <SyncStatus />
    </div>
  )
}
