import type { WaterContainer } from "@contracts/water"
import type { Language } from "@contracts/auth"
import { formatDisplayNumber } from "@/lib/number-format"

/** The containers by capacity, smallest first, ties by name; the API lists the default first instead. */
export function sortByCapacity(
  containers: readonly WaterContainer[],
): WaterContainer[] {
  return [...containers].sort(
    (a, b) => a.capacityMl - b.capacityMl || a.name.localeCompare(b.name),
  )
}

/** The default-container picker's options: "{name} · {ml} ml" by capacity, valued by container id. */
export function containerChoices(
  language: Language,
  containers: readonly WaterContainer[],
) {
  return sortByCapacity(containers).map((container) => ({
    label: `${container.name} · ${formatDisplayNumber(language, container.capacityMl)} ml`,
    value: container.id,
  }))
}
