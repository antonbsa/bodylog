import { ChartLineUp } from "@phosphor-icons/react/dist/csr/ChartLineUp"
import { GearSix } from "@phosphor-icons/react/dist/csr/GearSix"
import { House } from "@phosphor-icons/react/dist/csr/House"
import { List } from "@phosphor-icons/react/dist/csr/List"
import { useQuery } from "@tanstack/react-query"

import { lookupQuery } from "@/hooks/use-measurements"
import { getTodayIsoDate } from "@/lib/date-format"

/** The screens of the tab bar and the sidebar, in order. */
export const DESTINATIONS = [
  { icon: House, label: "nav.home", to: "/" },
  { icon: List, label: "nav.history", to: "/history" },
  { icon: ChartLineUp, label: "nav.trends", to: "/trends" },
  { icon: GearSix, label: "nav.settings", to: "/settings" },
] as const

/** Where the button that logs or edits today goes; a pending or failed lookup counts as no record. */
export function useTodayEntry() {
  const today = getTodayIsoDate()

  return {
    hasRecord: Boolean(useQuery(lookupQuery(today)).data?.item),
    to: `/entry?date=${today}`,
  }
}
