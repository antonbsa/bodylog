import { CalendarX } from "@phosphor-icons/react/dist/csr/CalendarX"
import { Check } from "@phosphor-icons/react/dist/csr/Check"
import { FastForward } from "@phosphor-icons/react/dist/csr/FastForward"
import { Flag } from "@phosphor-icons/react/dist/csr/Flag"
import { Hourglass } from "@phosphor-icons/react/dist/csr/Hourglass"
import { Target } from "@phosphor-icons/react/dist/csr/Target"
import { useLocation } from "react-router"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { formatApiErrorMessage } from "../../../../../infra/errors"
import { Button } from "../../components/Button"
import { Skeleton } from "../../components/Skeleton"
import { useGoal } from "../../hooks/useGoal"
import { useRefreshOnResume } from "../../hooks/useRefreshOnResume"
import { useSevenDayRecords } from "../../hooks/useSevenDayRecords"
import { useTabNavigate } from "../../hooks/useTabNavigate"
import type { GoalStatusKind } from "../../../../../types/goals"
import type { GoalTone } from "../../utils/goal-tone"
import {
  buildOverview,
  OVERVIEW_MISSING,
  type OverviewRow,
  type OverviewTrack,
} from "../../utils/overview"

const STATUS_ICON_SIZE = 14

const pillToneClass: Record<GoalTone, string> = {
  away: "bg-warning-muted text-warning",
  neutral: "bg-muted text-muted-foreground",
  toward: "bg-success-muted text-success",
}

const textToneClass: Record<GoalTone, string> = {
  away: "text-warning",
  neutral: "text-muted-foreground",
  toward: "text-success",
}

const fillToneClass: Record<GoalTone, string> = {
  away: "bg-warning",
  neutral: "bg-muted-foreground",
  toward: "bg-success",
}

const STATUS_ICON: Record<GoalStatusKind, typeof Check> = {
  ahead: FastForward,
  behind: Hourglass,
  deadline_passed: CalendarX,
  distance_only: Flag,
  in_band: Target,
  on_pace: Check,
  out_of_band: Target,
  reached: Flag,
}

type Status = NonNullable<OverviewRow["status"]>

function StatusIcon({ status }: { status: Status }) {
  const StatusGlyph = STATUS_ICON[status.kind]

  return <StatusGlyph aria-hidden size={STATUS_ICON_SIZE} weight="bold" />
}

function StatusPill({ status }: { status: Status }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap",
        pillToneClass[status.tone],
      )}
      data-slot="overview-status"
      data-tone={status.tone}
    >
      <StatusIcon status={status} />
      {status.label}
    </span>
  )
}

const percent = (fraction: number) => `${fraction * 100}%`

function BandFill({
  tone,
  track,
}: {
  tone: GoalTone
  track: Extract<OverviewTrack, { kind: "band" }>
}) {
  return (
    <div
      className={cn(
        "absolute inset-y-0 rounded-full opacity-40",
        fillToneClass[tone],
      )}
      style={{
        left: percent(track.start),
        width: percent(track.end - track.start),
      }}
    />
  )
}

/** Weight's track: the fill and dot at the average, a tick at today's expected point, or the Manter band around the target. */
function Track({ row }: { row: OverviewRow }) {
  const { status, track } = row

  if (!track) {
    return null
  }

  const tone = status?.tone ?? "neutral"

  return (
    <div aria-hidden className="grid gap-2">
      <div className="relative h-2 rounded-full bg-muted">
        {track.kind === "path" ? (
          <div
            className={cn(
              "absolute inset-y-0 left-0 rounded-full",
              fillToneClass[tone],
            )}
            style={{ width: percent(track.position) }}
          />
        ) : (
          <BandFill tone={tone} track={track} />
        )}
        {track.kind === "path" && track.expected !== null ? (
          <div
            className="absolute -top-1 h-4 -translate-x-1/2 border-l-2 border-foreground/60"
            data-slot="overview-expected"
            style={{ left: percent(track.expected) }}
          />
        ) : null}
        <div
          className={cn(
            "absolute top-1/2 size-4 -translate-1/2 rounded-full border-2 border-card",
            fillToneClass[tone],
          )}
          data-slot="overview-position"
          style={{ left: percent(track.position) }}
        />
      </div>
      {track.kind === "path" ? (
        <div className="flex justify-between gap-3 text-xs text-muted-foreground tabular-nums">
          <span>{track.from}</span>
          <span>{track.to}</span>
        </div>
      ) : (
        <p className="text-center text-xs text-muted-foreground tabular-nums">
          {track.caption}
        </p>
      )}
    </div>
  )
}

/** A secondary's compact track: fill and expected tick, or the Manter range and a dot; no labels (the row states the values). */
function MiniTrack({ row }: { row: OverviewRow }) {
  const { status, track } = row

  if (!track) {
    return null
  }

  const tone = status?.tone ?? "neutral"

  return (
    <div
      aria-hidden
      className="relative h-1 w-control shrink-0 rounded-full bg-muted"
    >
      {track.kind === "band" ? (
        <>
          <BandFill tone={tone} track={track} />
          <div
            className={cn(
              "absolute top-1/2 size-2 -translate-1/2 rounded-full",
              fillToneClass[tone],
            )}
            style={{ left: percent(track.position) }}
          />
        </>
      ) : (
        <div
          className={cn(
            "absolute inset-y-0 left-0 rounded-full",
            fillToneClass[tone],
          )}
          style={{ width: percent(track.position) }}
        />
      )}
      {track.kind === "path" && track.expected !== null ? (
        <div
          className="absolute -top-1 h-3 -translate-x-1/2 border-l-2 border-foreground/60"
          style={{ left: percent(track.expected) }}
        />
      ) : null}
    </div>
  )
}

function WeightGoal({ row }: { row: OverviewRow }) {
  // With a track, its end label carries the target, so the line states what's left
  const heading =
    row.track?.kind === "path" && row.remaining
      ? row.remaining
      : `Meta ${row.target}`

  return (
    <div className="grid gap-3">
      <div className="flex min-h-tap items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground tabular-nums">
          {heading}
        </span>
        {row.status ? (
          <StatusPill status={row.status} />
        ) : row.track?.kind !== "path" && row.remaining ? (
          <span className="text-sm text-muted-foreground tabular-nums">
            {row.remaining}
          </span>
        ) : null}
      </div>
      <Track row={row} />
    </div>
  )
}

/** The row's leading icon: its status, a neutral flag while it only has a distance to go, or an empty slot that keeps the rows aligned. */
function SecondaryMarker({ row }: { row: OverviewRow }) {
  return (
    <span className="flex size-4 shrink-0 items-center justify-center">
      {row.status ? (
        <span
          className={cn("flex", textToneClass[row.status.tone])}
          data-slot="overview-status"
          data-tone={row.status.tone}
          title={row.status.label}
        >
          <StatusIcon status={row.status} />
          <span className="sr-only">{row.status.label}</span>
        </span>
      ) : row.remaining ? (
        <span
          className={cn("flex", textToneClass.neutral)}
          data-slot="overview-distance"
          title={row.remaining}
        >
          <Flag aria-hidden size={STATUS_ICON_SIZE} weight="bold" />
        </span>
      ) : null}
    </span>
  )
}

function SecondaryGoal({ row }: { row: OverviewRow }) {
  return (
    <div
      className="flex items-center gap-3 text-sm"
      data-slot="overview-secondary"
    >
      <SecondaryMarker row={row} />
      <span className="w-control shrink-0 text-muted-foreground">
        {row.label}
      </span>
      <span className="min-w-0 flex-1 tabular-nums">
        <span className="text-base font-medium">{row.average}</span>{" "}
        <span className="text-xs text-muted-foreground">{row.targetLabel}</span>
      </span>
      {row.track ? (
        <MiniTrack row={row} />
      ) : row.remaining ? (
        <span className="text-xs text-muted-foreground tabular-nums">
          {row.remaining.toLowerCase()}
        </span>
      ) : null}
      {row.track && row.remaining ? (
        <span className="sr-only">{row.remaining}</span>
      ) : null}
    </div>
  )
}

/** `average` null while loading. */
function WeightHero({ average }: { average: string | null }) {
  return (
    <div className="mt-2 mb-3 flex h-control items-baseline">
      {average === null ? (
        <Skeleton className="h-control w-1/3" />
      ) : (
        <>
          <span
            className="text-5xl font-semibold tracking-tight tabular-nums"
            data-slot="overview-weight"
          >
            {average}
          </span>
          {average === OVERVIEW_MISSING ? null : (
            <span className="ml-1 text-base font-medium text-muted-foreground">
              kg
            </span>
          )}
        </>
      )}
    </div>
  )
}

export function OverviewCard({ today }: { today: string }) {
  const records = useSevenDayRecords(today)
  const goal = useGoal()
  const { navigate } = useTabNavigate()
  const { pathname } = useLocation()

  function reload() {
    records.refetch()
    goal.refetch()
  }

  useRefreshOnResume(reload)

  const failed =
    (records.data === undefined && records.isError) ||
    (goal.data === undefined && goal.isError)
  const failure = failed ? (records.error ?? goal.error) : null
  const loading =
    !failed && (records.data === undefined || goal.data === undefined)
  const overview =
    records.data && goal.data
      ? buildOverview(records.data, goal.data.goal, today)
      : null

  return (
    <Card
      aria-busy={loading}
      aria-label="Últimos 7 dias"
      asChild
      className="py-4"
    >
      <section>
        <span className="text-sm text-muted-foreground">Últimos 7 dias</span>
        <WeightHero
          average={
            overview
              ? overview.weight.average
              : failed
                ? OVERVIEW_MISSING
                : null
          }
        />
        {failed ? (
          <div
            className="grid justify-items-start gap-3 border-t border-border pt-3 text-base"
            role="alert"
          >
            <p>{formatApiErrorMessage(failure)}</p>
            <Button onClick={reload} type="button" variant="secondary">
              Tentar de novo
            </Button>
          </div>
        ) : overview === null ? (
          <div className="flex h-tap items-center border-t border-border">
            <Skeleton className="h-4 w-1/3" />
          </div>
        ) : overview.emptyAccount ? (
          <div className="grid gap-4 border-t border-border pt-3">
            <p className="text-base text-muted-foreground">
              Sem medidas ainda. Registre o primeiro peso para ver a média dos
              últimos 7 dias.
            </p>
            <Button
              className="w-full"
              onClick={() =>
                navigate(`/registro?data=${today}`, { from: pathname })
              }
              type="button"
            >
              Registrar hoje
            </Button>
          </div>
        ) : overview.weight.target === null ? (
          <div className="flex h-tap items-center border-t border-border">
            <button
              className="text-sm text-muted-foreground underline underline-offset-4"
              onClick={() => navigate("/meta")}
              type="button"
            >
              Definir meta
            </button>
          </div>
        ) : (
          <div className="grid gap-3 border-t border-border pt-3">
            <WeightGoal row={overview.weight} />
            {overview.secondary.map((row) => (
              <SecondaryGoal key={row.metric} row={row} />
            ))}
          </div>
        )}
      </section>
    </Card>
  )
}
