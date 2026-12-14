import { CalendarX } from "@phosphor-icons/react/dist/csr/CalendarX"
import { useLanguage } from "@/hooks/use-language"
import { Check } from "@phosphor-icons/react/dist/csr/Check"
import { FastForward } from "@phosphor-icons/react/dist/csr/FastForward"
import { Flag } from "@phosphor-icons/react/dist/csr/Flag"
import { Hourglass } from "@phosphor-icons/react/dist/csr/Hourglass"
import { Target } from "@phosphor-icons/react/dist/csr/Target"
import { useLocation } from "react-router"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { formatApiErrorMessage } from "@/lib/error-text"
import { Button } from "@/components/busy-button"
import { Skeleton } from "@/components/skeleton"
import { useGoal } from "@/hooks/use-goal"
import { useRefreshOnResume } from "@/hooks/use-refresh-on-resume"
import { useSevenDayRecords } from "@/hooks/use-measurements"
import { useTabNavigate } from "@/hooks/use-tab-navigate"
import { useUnits } from "@/hooks/use-units"
import type { GoalStatusKind } from "@contracts/goals"
import type { GoalTone } from "@/lib/goal-tone"
import {
  buildOverview,
  OVERVIEW_MISSING,
  type OverviewRow,
  type OverviewTrack,
} from "@/routes/home/lib/overview"
import {
  toneBadgeClass,
  toneFillClass,
  toneTextClass,
} from "@/components/tone-class"

const STATUS_ICON_SIZE = 14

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
        toneBadgeClass[status.tone],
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

const TRACK_SIZE_CLASS = {
  large: {
    bar: "h-2",
    dot: "size-4 border-2 border-card",
    tick: "h-4",
  },
  small: { bar: "h-1 w-control shrink-0", dot: "size-2", tick: "h-3" },
} as const

/** The bar both tracks share: fill up to the average or the Manter band, today's expected tick, and a dot at the average. */
function TrackBar({
  size,
  tone,
  track,
}: {
  size: keyof typeof TRACK_SIZE_CLASS
  tone: GoalTone
  track: OverviewTrack
}) {
  const sizeClass = TRACK_SIZE_CLASS[size]

  return (
    <div
      aria-hidden
      className={cn("relative rounded-full bg-muted", sizeClass.bar)}
    >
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
      {track.kind === "path" && track.expected !== null ? (
        <div
          className={cn(
            "absolute -top-1 -translate-x-1/2 border-l-2 border-foreground/60",
            sizeClass.tick,
          )}
          data-slot="overview-expected"
          style={{ left: percent(track.expected) }}
        />
      ) : null}
      <div
        className={cn(
          "absolute top-1/2 -translate-1/2 rounded-full",
          sizeClass.dot,
          toneFillClass[tone],
        )}
        data-slot="overview-position"
        style={{ left: percent(track.position) }}
      />
    </div>
  )
}

/** Weight's track, labeled with its ends or the Manter band's caption. */
function Track({ row }: { row: OverviewRow }) {
  const { status, track } = row

  if (!track) {
    return null
  }

  return (
    <div className="grid gap-2">
      <TrackBar size="large" tone={status?.tone ?? "neutral"} track={track} />
      {track.kind === "path" ? (
        <div
          aria-hidden
          className="flex justify-between gap-3 text-xs text-muted-foreground tabular-nums"
        >
          <span>{track.from}</span>
          <span>{track.to}</span>
        </div>
      ) : (
        <p
          aria-hidden
          className="text-center text-xs text-muted-foreground tabular-nums"
        >
          {track.caption}
        </p>
      )}
    </div>
  )
}

function WeightGoal({ row }: { row: OverviewRow }) {
  const { t } = useLanguage()
  // With a track, its end label carries the target, so the line states what's left
  const heading =
    row.track?.kind === "path" && row.remaining
      ? row.remaining
      : t("overview.goalTarget", { target: row.target ?? "" })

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
          className={cn("flex", toneTextClass[row.status.tone])}
          data-slot="overview-status"
          data-tone={row.status.tone}
          title={row.status.label}
        >
          <StatusIcon status={row.status} />
          <span className="sr-only">{row.status.label}</span>
        </span>
      ) : row.remaining ? (
        <span
          className={cn("flex", toneTextClass.neutral)}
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
        <TrackBar
          size="small"
          tone={row.status?.tone ?? "neutral"}
          track={row.track}
        />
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
function WeightHero({
  average,
  unit,
}: {
  average: string | null
  unit: string
}) {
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
              {unit}
            </span>
          )}
        </>
      )}
    </div>
  )
}

export function OverviewCard({ today }: { today: string }) {
  const { language, t } = useLanguage()
  const units = useUnits()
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
      ? buildOverview(language, records.data, goal.data.goal, today, units)
      : null

  return (
    <Card
      aria-busy={loading}
      aria-label={t("overview.title")}
      asChild
      className="py-4"
    >
      <section>
        <span className="text-sm text-muted-foreground">
          {t("overview.title")}
        </span>
        <WeightHero
          average={
            overview
              ? overview.weight.average
              : failed
                ? OVERVIEW_MISSING
                : null
          }
          unit={units.weight}
        />
        {failed ? (
          <div
            className="grid justify-items-start gap-3 border-t border-border pt-3 text-base"
            role="alert"
          >
            <p>{formatApiErrorMessage(language, failure)}</p>
            <Button onClick={reload} type="button" variant="secondary">
              {t("common.retry")}
            </Button>
          </div>
        ) : overview === null ? (
          <div className="flex h-tap items-center border-t border-border">
            <Skeleton className="h-4 w-1/3" />
          </div>
        ) : overview.emptyAccount ? (
          <div className="grid gap-4 border-t border-border pt-3">
            <p className="text-base text-muted-foreground">
              {t("overview.empty")}
            </p>
            <Button
              className="w-full"
              onClick={() =>
                navigate(`/entry?date=${today}`, { from: pathname })
              }
              type="button"
            >
              {t("common.logToday")}
            </Button>
          </div>
        ) : overview.weight.target === null ? (
          <div className="flex h-tap items-center border-t border-border">
            <button
              className="text-sm text-muted-foreground underline underline-offset-4"
              onClick={() => navigate("/meta")}
              type="button"
            >
              {t("overview.setGoal")}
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
