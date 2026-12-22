import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft"
import { Link } from "react-router"
import { IconButton } from "@/components/ui/icon-button"

/** The round link from a Settings subscreen back to Settings; `label` is its accessible name. */
export function BackLink({ label }: { label: string }) {
  return (
    <IconButton aria-label={label} asChild className="mt-2" variant="outline">
      <Link to="/settings">
        <CaretLeft aria-hidden="true" weight="bold" />
      </Link>
    </IconButton>
  )
}
