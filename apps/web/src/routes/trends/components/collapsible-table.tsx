import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown"

import { Card } from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { cn } from "@/lib/utils"

const cellClass = "border-t border-border px-1 py-2 text-right first:text-left"
const headClass = "font-medium text-muted-foreground"

/** The accessible alternative to a chart: a table collapsed under `title`, with the first column as row headers. */
export function CollapsibleTable({
  heads,
  rows,
  slot,
  title,
}: {
  heads: readonly string[]
  rows: ReadonlyArray<{ cells: readonly string[]; key: string; label: string }>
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
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {heads.map((head) => (
                  <th
                    className={cn(cellClass, headClass)}
                    key={head}
                    scope="col"
                  >
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>
                  <th className={cn(cellClass, "font-normal")} scope="row">
                    {row.label}
                  </th>
                  {row.cells.map((cell, index) => (
                    <td className={cn(cellClass, "tabular-nums")} key={index}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  )
}
