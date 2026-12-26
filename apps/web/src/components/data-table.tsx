import { cn } from "@/lib/utils"

const cellClass = "border-t border-border px-1 py-2 text-right first:text-left"
const headClass = "font-medium text-muted-foreground"

export type DataTableContent = {
  heads: readonly string[]
  rows: ReadonlyArray<{ cells: readonly string[]; key: string; label: string }>
}

/** A chart's numbers as a table, with the first column as row headers. */
export function DataTable({ heads, rows }: DataTableContent) {
  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr>
          {heads.map((head) => (
            <th className={cn(cellClass, headClass)} key={head} scope="col">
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
  )
}
