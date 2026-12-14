import { useSessionUser } from "@/hooks/use-session-user"
import { unitsOf, type Units } from "@/lib/units"

/** The signed-in account's weight and length units. */
export function useUnits(): Units {
  return unitsOf(useSessionUser().data)
}
