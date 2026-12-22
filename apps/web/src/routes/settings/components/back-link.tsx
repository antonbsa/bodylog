import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft"
import { Link } from "react-router"

/** The round link from a Settings subscreen back to Settings; `label` is its accessible name. */
export function BackLink({ label }: { label: string }) {
  return (
    <Link
      aria-label={label}
      className="mt-2 grid size-tap place-items-center rounded-full border border-border bg-card text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      to="/settings"
    >
      <CaretLeft aria-hidden="true" size={22} weight="bold" />
    </Link>
  )
}
