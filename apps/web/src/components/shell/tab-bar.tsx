import { useLayoutEffect, useRef } from "react"
import { ChartLineUp } from "@phosphor-icons/react/dist/csr/ChartLineUp"
import { GearSix } from "@phosphor-icons/react/dist/csr/GearSix"
import { House } from "@phosphor-icons/react/dist/csr/House"
import { List } from "@phosphor-icons/react/dist/csr/List"
import { PencilSimple } from "@phosphor-icons/react/dist/csr/PencilSimple"
import { Plus } from "@phosphor-icons/react/dist/csr/Plus"
import { useQuery } from "@tanstack/react-query"
import { NavLink, useLocation } from "react-router"

import { SyncStrip } from "@/components/shell/sync-strip"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/hooks/use-language"
import { lookupQuery } from "@/hooks/use-measurements"
import { useTabNavigate } from "@/hooks/use-tab-navigate"
import { getTodayIsoDate } from "@/lib/date-format"

const TAB_ICON_SIZE = 24

function Tab({
  end,
  icon: Icon,
  label,
  onActiveClick,
  to,
}: {
  end?: boolean
  icon: typeof House
  label: string
  onActiveClick: () => void
  to: string
}) {
  const { replace } = useTabNavigate()
  // Not isActive, which also covers subscreens such as /settings/fields, where the tab navigates.
  const isCurrentScreen = useLocation().pathname === to

  return (
    <NavLink
      className="flex min-h-control flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium text-muted-foreground transition-colors duration-200 outline-none select-none touch-callout-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:text-primary"
      end={end}
      onClick={isCurrentScreen ? onActiveClick : undefined}
      replace={replace}
      to={to}
    >
      {({ isActive }) => (
        <>
          <Icon
            aria-hidden="true"
            size={TAB_ICON_SIZE}
            weight={isActive ? "bold" : "regular"}
          />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  )
}

export function TabBar({ onActiveTabClick }: { onActiveTabClick: () => void }) {
  const { t } = useLanguage()
  const { replace } = useTabNavigate()
  const { pathname } = useLocation()
  const barRef = useRef<HTMLDivElement>(null)
  const today = getTodayIsoDate()
  // Pending and failed lookups fall back to the create state.
  const hasTodayRecord = Boolean(useQuery(lookupQuery(today)).data?.item)

  // Publishes the bar height (safe area included) so toasts can sit above it.
  useLayoutEffect(() => {
    const bar = barRef.current
    const root = document.documentElement

    if (!bar) {
      return
    }

    const publish = () =>
      root.style.setProperty("--tabbar-h", `${bar.offsetHeight}px`)
    const observer = new ResizeObserver(publish)

    observer.observe(bar)
    publish()

    return () => {
      observer.disconnect()
      root.style.removeProperty("--tabbar-h")
    }
  }, [])

  return (
    // In flow, not fixed: the content above scrolls and the bar stays put.
    <div
      className="relative flex-none border-t border-border bg-background pb-safe"
      data-slot="tab-bar"
      ref={barRef}
    >
      <SyncStrip />
      <nav
        aria-label={t("nav.main")}
        className="mx-auto grid max-w-form grid-cols-5 items-center px-safe-2 py-2"
      >
        <Tab
          end
          icon={House}
          label={t("nav.home")}
          onActiveClick={onActiveTabClick}
          to="/"
        />
        <Tab
          icon={List}
          label={t("nav.history")}
          onActiveClick={onActiveTabClick}
          to="/history"
        />
        <NavLink
          aria-label={t(hasTodayRecord ? "nav.entry.edit" : "nav.entry.create")}
          className={cn(
            "grid size-control place-items-center justify-self-center rounded-full transition-transform outline-none select-none touch-callout-none active:scale-95 focus-visible:ring-3 focus-visible:ring-ring/50",
            hasTodayRecord
              ? "border border-border bg-card text-foreground"
              : "bg-primary text-primary-foreground",
          )}
          replace={replace}
          state={{ from: pathname }}
          to={`/entry?date=${today}`}
        >
          {hasTodayRecord ? (
            <PencilSimple aria-hidden="true" size={26} weight="bold" />
          ) : (
            <Plus aria-hidden="true" size={26} weight="bold" />
          )}
        </NavLink>
        <Tab
          icon={ChartLineUp}
          label={t("nav.trends")}
          onActiveClick={onActiveTabClick}
          to="/trends"
        />
        <Tab
          icon={GearSix}
          label={t("nav.settings")}
          onActiveClick={onActiveTabClick}
          to="/settings"
        />
      </nav>
    </div>
  )
}
