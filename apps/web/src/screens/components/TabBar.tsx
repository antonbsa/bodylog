import { useLayoutEffect, useRef } from "react"
import { ChartLineUp } from "@phosphor-icons/react/dist/csr/ChartLineUp"
import { GearSix } from "@phosphor-icons/react/dist/csr/GearSix"
import { House } from "@phosphor-icons/react/dist/csr/House"
import { List } from "@phosphor-icons/react/dist/csr/List"
import { PencilSimple } from "@phosphor-icons/react/dist/csr/PencilSimple"
import { Plus } from "@phosphor-icons/react/dist/csr/Plus"
import { useQuery } from "@tanstack/react-query"
import { NavLink, useLocation } from "react-router"

import { cn } from "@/lib/utils"
import { lookupQuery } from "../../hooks/useRegistrationData"
import { useTabNavigate } from "../../hooks/useTabNavigate"
import { getTodayIsoDate } from "../../utils/date-format"

const TAB_ICON_SIZE = 24

function Tab({
  end,
  icon: Icon,
  label,
  to,
}: {
  end?: boolean
  icon: typeof House
  label: string
  to: string
}) {
  const { replace } = useTabNavigate()

  return (
    <NavLink
      className="flex min-h-control flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:text-primary"
      end={end}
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

export function TabBar() {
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
      className="flex-none border-t border-border bg-background pb-safe"
      data-slot="tab-bar"
      ref={barRef}
    >
      <nav
        aria-label="Navegação principal"
        className="mx-auto grid max-w-form grid-cols-5 items-center px-safe-2 py-2"
      >
        <Tab end icon={House} label="Início" to="/" />
        <Tab icon={List} label="Histórico" to="/historico" />
        <NavLink
          aria-label={
            hasTodayRecord ? "Editar medida de hoje" : "Registrar medida"
          }
          className={cn(
            "grid size-control place-items-center justify-self-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            hasTodayRecord
              ? "border border-border bg-card text-foreground"
              : "bg-primary text-primary-foreground",
          )}
          replace={replace}
          state={{ from: pathname }}
          to={`/registro?data=${today}`}
        >
          {hasTodayRecord ? (
            <PencilSimple aria-hidden="true" size={26} weight="bold" />
          ) : (
            <Plus aria-hidden="true" size={26} weight="bold" />
          )}
        </NavLink>
        <Tab icon={ChartLineUp} label="Tendências" to="/tendencias" />
        <Tab icon={GearSix} label="Ajustes" to="/ajustes" />
      </nav>
    </div>
  )
}
