import { CalendarX } from "@phosphor-icons/react/dist/csr/CalendarX"
import { Check } from "@phosphor-icons/react/dist/csr/Check"
import { ClockCountdown } from "@phosphor-icons/react/dist/csr/ClockCountdown"
import { FastForward } from "@phosphor-icons/react/dist/csr/FastForward"
import { Flag } from "@phosphor-icons/react/dist/csr/Flag"
import { SealCheck } from "@phosphor-icons/react/dist/csr/SealCheck"
import { Target } from "@phosphor-icons/react/dist/csr/Target"

import { toneBadgeClass, toneFillClass } from "@/components/tone-class"
import type { GoalStatusKind } from "@contracts/goals"
import type { GoalTone } from "@/lib/goal-tone"
import { cn } from "@/lib/utils"
import type { OverviewRow, OverviewTrack } from "@/routes/home/lib/overview"

const STATUS_ICON_SIZE = 14

const STATUS_ICON: Record<GoalStatusKind, typeof Check> = {
  ahead: FastForward,
  behind: ClockCountdown,
  deadline_passed: CalendarX,
  distance_only: Flag,
  in_band: Target,
  on_pace: Check,
  out_of_band: Target,
  reached: SealCheck,
}

export type Status = NonNullable<OverviewRow["status"]>

export function StatusIcon({ kind }: { kind: GoalStatusKind }) {
  const StatusGlyph = STATUS_ICON[kind]

  return <StatusGlyph aria-hidden size={STATUS_ICON_SIZE} weight="bold" />
}

export function StatusPill({
  label,
  kind,
  tone,
}: {
  kind: GoalStatusKind
  label: string
  tone: GoalTone
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap",
        toneBadgeClass[tone],
      )}
      data-slot="overview-status"
      data-tone={tone}
    >
      <StatusIcon kind={kind} />
      {label}
    </span>
  )
}

const percent = (fraction: number) => `${fraction * 100}%`

/** The pace window: a glass box over the bar, drawn between the fill and the dot. */
function PaceWindow({ left, width }: { left: number; width: number }) {
  return (
    <div
      className="absolute -inset-y-1 rounded-sm bg-foreground/15"
      data-slot="overview-window"
      style={{ left: percent(left), width: percent(width) }}
    />
  )
}

/** The average's dot, ringed in the card's color so it stays readable over the fill and the window. */
function Dot({
  position,
  size,
  tone,
}: {
  position: number
  size: "large" | "small"
  tone: GoalTone
}) {
  return (
    <div
      className={cn(
        "absolute top-1/2 -translate-1/2 rounded-full border-2 border-card",
        size === "large" ? "size-4" : "size-3",
        toneFillClass[tone],
      )}
      data-slot="overview-position"
      style={{ left: percent(position) }}
    />
  )
}

/** Weight's bar: fill up to the average (or the Manter band), the pace window and the dot. */
export function TrackBar({
  tone,
  track,
}: {
  tone: GoalTone
  track: OverviewTrack
}) {
  return (
    <div aria-hidden className="relative h-2 rounded-full bg-muted">
      <div
        className={cn(
          "absolute inset-y-0 rounded-full",
          track.kind === "band" && "opacity-40",
          toneFillClass[tone],
        )}
        style={
          track.kind === "band"
            ? {
                left: percent(track.start),
                width: percent(track.end - track.start),
              }
            : { left: 0, width: percent(track.position) }
        }
      />
      {track.kind === "path" && track.window ? (
        <PaceWindow left={track.window.left} width={track.window.width} />
      ) : null}
      <Dot position={track.position} size="large" tone={tone} />
    </div>
  )
}

/** A pace-only gauge: the window is always the middle third, behind to its left and ahead to its right. */
export function PaceGauge({
  position,
  tone,
}: {
  position: number
  tone: GoalTone
}) {
  return (
    <div aria-hidden className="relative h-1 w-full rounded-full bg-muted">
      <PaceWindow left={1 / 3} width={1 / 3} />
      <Dot position={position} size="small" tone={tone} />
    </div>
  )
}

/** The thin bar of time above the weight bar: how much of the way to the deadline has passed. */
export function DeadlineBar({
  elapsed,
  total,
}: {
  elapsed: number
  total: number
}) {
  return (
    <div aria-hidden className="h-1 rounded-full bg-muted">
      <div
        className="h-full rounded-full bg-muted-foreground"
        style={{ width: percent(Math.min(1, elapsed / total)) }}
      />
    </div>
  )
}

/** A start or target end label of a path track. */
export function TrackEnds({ from, to }: { from: string; to: string }) {
  return (
    <div
      aria-hidden
      className="flex justify-between gap-3 text-xs text-muted-foreground tabular-nums"
    >
      <span>{from}</span>
      <span>{to}</span>
    </div>
  )
}
