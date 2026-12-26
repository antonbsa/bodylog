import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown"

import { Card } from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { DataTable, type DataTableContent } from "@/components/data-table"

/** The accessible alternative to a chart: a table collapsed under `title`, with the first column as row headers. */
export function CollapsibleTable({
  heads,
  rows,
  slot,
  title,
}: DataTableContent & {
  slot: string
  title: string
}) {
  return (
    <Card data-slot={slot}>
      <Collapsible>
        <CollapsibleTrigger className="group flex min-h-tap w-full items-center justify-between px-1 text-sm text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          {title}
          <CaretDown
            aria-hidden="true"
            className="transition-transform group-data-open:rotate-180 motion-reduce:transition-none"
            size={16}
            weight="bold"
          />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <DataTable heads={heads} rows={rows} />
        </CollapsibleContent>
      </Collapsible>
    </Card>
  )
}
