import { useState, type ReactNode } from "react"
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown"

import { DataTable, type DataTableContent } from "@/components/data-table"
import { MetricIcon, type MetricIconKey } from "@/components/metric-icon"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { trackHeightClass } from "@/routes/home/components/track-height-class"
import type { TrackMode } from "@/routes/home/lib/track-geometry"
import { cn } from "@/lib/utils"

/** The name keeps its place at the top while the row grows or shrinks; centering it would make it jump with the height. */
const nameTopClass: Record<TrackMode, string> = {
  dim: "pt-track-name",
  open: "pt-3",
  row: "pt-3",
}

/** Numbers that a row swaps when it changes size: they fade in, except on the first render. Key them by the mode. */
export const trackSwapClass =
  "duration-200 group-data-switched/track:animate-in group-data-switched/track:fade-in-0"

/** Splits a long table in two side by side, so it takes half the height. */
function getTableColumns({ heads, rows }: DataTableContent) {
  const middle = Math.ceil(rows.length / 2)

  return [rows.slice(0, middle), rows.slice(middle)]
    .filter((column) => column.length > 0)
    .map((column) => ({ heads, rows: column }))
}

/**
 * One metric of the wide weekly card: its numbers on the left and its chart on the right. The whole collapsed row expands it;
 * expanded, only its name collapses it, so a click on the chart being read does nothing.
 */
export function TrackRow({
  chart,
  details,
  footer,
  icon,
  isTall = false,
  label,
  mode,
  onToggle,
  summary,
  table,
}: {
  chart: ReactNode
  /** Under the name while expanded. */
  details: ReactNode
  /** Under the chart while expanded. */
  footer?: ReactNode
  icon: MetricIconKey
  label: string
  mode: TrackMode
  onToggle: () => void
  /** The week's numbers beside the name while collapsed. */
  summary: ReactNode
  /** Whether the collapsed numbers take three lines, which leave less room above the name. */
  isTall?: boolean
  table: { content: DataTableContent; title: string } | null
}) {
  const [isTableOpen, setIsTableOpen] = useState(false)
  const [initialMode] = useState(mode)
  const [hasSwitched, setHasSwitched] = useState(false)
  const isOpen = mode === "open"

  if (!hasSwitched && mode !== initialMode) {
    setHasSwitched(true)
  }

  function toggle() {
    setIsTableOpen(false)
    onToggle()
  }

  return (
    <Collapsible
      className="group/track border-t border-border first:border-t-0"
      data-mode={mode}
      data-switched={hasSwitched ? "" : undefined}
      data-track={icon}
      onOpenChange={setIsTableOpen}
      open={isOpen && isTableOpen}
    >
      <div
        className={cn(
          "flex overflow-hidden transition-all duration-200 ease-chart",
          trackHeightClass[mode],
          !isOpen && "cursor-pointer hover:bg-muted/50 active:bg-muted",
        )}
      >
        <div className="flex w-track-label shrink-0 flex-col">
          {/* eslint-disable-next-line no-restricted-syntax -- a track's name and numbers are its own button, as tall as the row */}
          <button
            aria-expanded={isOpen}
            className={cn(
              "flex items-start rounded-md pl-4 text-left transition-all duration-200 ease-chart outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
              isOpen ? "min-h-tap active:opacity-60" : "h-full",
              mode === "row" && isTall ? "pt-1" : nameTopClass[mode],
            )}
            onClick={toggle}
            type="button"
          >
            {isOpen ? <TrackName icon={icon} isOpen label={label} /> : summary}
          </button>
          {isOpen ? (
            <div
              className={cn("flex flex-1 flex-col pb-2 pl-4", trackSwapClass)}
            >
              {details}
              {table ? (
                <CollapsibleTrigger className="group mt-auto flex min-h-tap items-center gap-1 self-start rounded-md text-sm font-semibold text-primary transition-opacity outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-60">
                  {table.title}
                  <CaretDown
                    aria-hidden="true"
                    className="transition-transform group-data-open:rotate-180 motion-reduce:transition-none"
                    size={12}
                    weight="bold"
                  />
                </CollapsibleTrigger>
              ) : null}
            </div>
          ) : null}
        </div>
        {/* A pointer shortcut for the button, which already has the name and the keyboard. */}
        <div
          className="min-w-0 flex-1 touch-pan-y select-none touch-callout-none"
          data-track-chart=""
          onClick={isOpen ? undefined : toggle}
        >
          {chart}
        </div>
      </div>
      {footer ? (
        <Collapsible open={isOpen}>
          <CollapsibleContent className="duration-200 ease-chart">
            {footer}
          </CollapsibleContent>
        </Collapsible>
      ) : null}
      {table ? (
        <CollapsibleContent>
          <div className="grid grid-cols-2 items-start gap-8 px-4 pb-4">
            {getTableColumns(table.content).map((column) => (
              <DataTable key={column.rows[0].key} {...column} />
            ))}
          </div>
        </CollapsibleContent>
      ) : null}
    </Collapsible>
  )
}

/** A metric's icon and name; `withCaret` where the row has room to say that it opens. */
export function TrackName({
  icon,
  isOpen = false,
  label,
  withCaret = true,
}: {
  icon: MetricIconKey
  isOpen?: boolean
  label: string
  withCaret?: boolean
}) {
  return (
    <span
      className={cn(
        "flex items-baseline gap-1 whitespace-nowrap",
        isOpen ? "text-base font-semibold" : "text-sm text-muted-foreground",
      )}
    >
      <MetricIcon metric={icon} />
      {label}
      {withCaret ? (
        <CaretDown
          aria-hidden="true"
          className={cn("shrink-0 self-center", isOpen && "rotate-180")}
          size={10}
          weight="bold"
        />
      ) : null}
    </span>
  )
}

/** In place of a chart that has nothing to draw. */
export function TrackMessage({ children }: { children: ReactNode }) {
  return (
    <p className="flex h-full items-center px-4 text-sm text-muted-foreground">
      {children}
    </p>
  )
}

/** The numbers of the period under an expanded metric's week. */
export function TrackFacts({
  facts,
}: {
  facts: ReadonlyArray<{ label: string; note?: string; value: string }>
}) {
  return (
    <dl className="mt-3 flex flex-col gap-1 text-sm">
      {facts.map(({ label, note, value }) => (
        <div className="flex items-baseline gap-3" key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="tabular-nums">
            <span className="font-semibold">{value}</span>
            {note ? (
              <span className="text-xs text-muted-foreground"> {note}</span>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  )
}
