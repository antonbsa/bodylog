import { ArrowDown } from "@phosphor-icons/react/dist/csr/ArrowDown"
import { ArrowUp } from "@phosphor-icons/react/dist/csr/ArrowUp"
import { Equals } from "@phosphor-icons/react/dist/csr/Equals"

import { cn } from "@/lib/utils"
import type { VariationChip } from "../../utils/dashboard-summary"
import type { GoalTone } from "../../utils/goal-tone"

const CHIP_ICON_SIZE = 14

const chipClass =
  "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs whitespace-nowrap"

const toneClass: Record<GoalTone, string> = {
  away: "bg-warning-muted text-warning",
  neutral: "bg-muted text-muted-foreground",
  toward: "bg-success-muted text-success",
}

function ChipIcon({ direction }: { direction: VariationChip["direction"] }) {
  const props = {
    "aria-hidden": true,
    size: CHIP_ICON_SIZE,
    weight: "bold",
  } as const

  if (direction === "up") {
    return <ArrowUp {...props} />
  }

  if (direction === "down") {
    return <ArrowDown {...props} />
  }

  return direction === "stable" ? <Equals {...props} /> : null
}

/** The variation pill shared by the weekly and Tendências cards; neutral unless a goal tone is given. */
export function VariationBadge({
  chip,
  tone = "neutral",
}: {
  chip: VariationChip
  tone?: GoalTone
}) {
  return (
    <span className={cn(chipClass, toneClass[tone])} data-tone={tone}>
      <ChipIcon direction={chip.direction} />
      {chip.text}
    </span>
  )
}
