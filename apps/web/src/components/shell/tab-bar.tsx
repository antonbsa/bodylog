import { useLayoutEffect, useRef } from "react"
import { PencilSimple } from "@phosphor-icons/react/dist/csr/PencilSimple"
import { Plus } from "@phosphor-icons/react/dist/csr/Plus"
import { NavLink, useLocation } from "react-router"

import { DESTINATIONS, useTodayEntry } from "@/components/shell/destinations"
import { SyncStrip } from "@/components/shell/sync-strip"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/hooks/use-language"
import { useTabNavigate } from "@/hooks/use-tab-navigate"

const TAB_ICON_SIZE = 24

function Tab({
  end,
  icon: Icon,
  label,
  onActiveClick,
  to,
}: {
  end?: boolean
  icon: (typeof DESTINATIONS)[number]["icon"]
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
      <Icon aria-hidden="true" size={TAB_ICON_SIZE} />
      <span>{label}</span>
    </NavLink>
  )
}

export function TabBar({ onActiveTabClick }: { onActiveTabClick: () => void }) {
  const { t } = useLanguage()
  const { originState, replace } = useTabNavigate()
  const barRef = useRef<HTMLDivElement>(null)
  const { hasRecord, to: entryPath } = useTodayEntry()
  const renderTabs = (destinations: readonly (typeof DESTINATIONS)[number][]) =>
    destinations.map(({ icon, label, to }) => (
      <Tab
        end={to === "/"}
        icon={icon}
        key={to}
        label={t(label)}
        onActiveClick={onActiveTabClick}
        to={to}
      />
    ))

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
        {renderTabs(DESTINATIONS.slice(0, 2))}
        <NavLink
          aria-label={t(hasRecord ? "nav.entry.edit" : "nav.entry.create")}
          className={cn(
            "grid size-control place-items-center justify-self-center rounded-full transition-transform outline-none select-none touch-callout-none active:scale-95 focus-visible:ring-3 focus-visible:ring-ring/50",
            hasRecord
              ? "border border-border bg-card text-foreground"
              : "bg-primary text-primary-foreground",
          )}
          replace={replace}
          state={originState}
          to={entryPath}
        >
          {hasRecord ? (
            <PencilSimple aria-hidden="true" size={26} weight="bold" />
          ) : (
            <Plus aria-hidden="true" size={26} weight="bold" />
          )}
        </NavLink>
        {renderTabs(DESTINATIONS.slice(2))}
      </nav>
    </div>
  )
}
