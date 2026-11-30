import { ArrowDown } from "@phosphor-icons/react/dist/csr/ArrowDown"
import { ArrowUp } from "@phosphor-icons/react/dist/csr/ArrowUp"
import { Equals } from "@phosphor-icons/react/dist/csr/Equals"

import type { VariationChip } from "../../utils/dashboard-summary"

const CHIP_ICON_SIZE = 14

const chipClass =
  "inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs whitespace-nowrap text-muted-foreground"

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

/** The neutral pill shared by the weekly and Tendências variations. */
export function VariationBadge({ chip }: { chip: VariationChip }) {
  return (
    <span className={chipClass}>
      <ChipIcon direction={chip.direction} />
      {chip.text}
    </span>
  )
}
