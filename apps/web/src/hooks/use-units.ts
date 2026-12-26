import { useMemo } from "react"

import { useSessionUser } from "@/hooks/use-session-user"
import { unitsOf, type Units } from "@/lib/units"

/** The signed-in account's weight and length units; the same object until the account changes. */
export function useUnits(): Units {
  const user = useSessionUser().data

  return useMemo(() => unitsOf(user), [user])
}
