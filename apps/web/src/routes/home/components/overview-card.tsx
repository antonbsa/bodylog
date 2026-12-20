import { useLanguage } from "@/hooks/use-language"
import { Flag } from "@phosphor-icons/react/dist/csr/Flag"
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
import {
  buildOverview,
  OVERVIEW_MISSING,
  type OverviewRow,
} from "@/routes/home/lib/overview"
import { OverviewLegendDialog } from "@/routes/home/components/overview-legend"
import {
  DeadlineBar,
  PaceGauge,
  StatusIcon,
  StatusPill,
  TrackBar,
  TrackEnds,
} from "@/routes/home/components/overview-track"
import { toneTextClass } from "@/components/tone-class"

/** Weight's deadline bar, bar, window and ends, or the Manter band's caption. */
function Track({ row }: { row: OverviewRow }) {
  const { t } = useLanguage()
  const { status, track } = row

  if (!track) {
    return null
  }

  return (
    <div className="grid gap-2">
      {track.kind === "path" && track.time ? (
        <div className="grid gap-1">
          <div
            aria-hidden
            className="flex justify-between text-xs text-muted-foreground tabular-nums"
          >
            <span>{t("overview.deadline")}</span>
            <span>
              {t("overview.deadline.day", {
                elapsed: track.time.elapsed,
                total: track.time.total,
              })}
            </span>
          </div>
          <DeadlineBar elapsed={track.time.elapsed} total={track.time.total} />
        </div>
      ) : null}
      <TrackBar tone={status?.tone ?? "neutral"} track={track} />
      {track.kind === "path" ? (
        <TrackEnds from={track.from} to={track.to} />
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
      ? (row.remainingIn ?? row.remaining)
      : t("overview.goalTarget", { target: row.target ?? "" })

  return (
    <div className="grid gap-3">
      <div className="flex min-h-tap items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground tabular-nums">
          {heading}
        </span>
        {row.status ? (
          <StatusPill
            kind={row.status.kind}
            label={row.status.label}
            tone={row.status.tone}
          />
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

/** The row's leading icon: its status, a neutral flag while it only has a distance to go, or nothing. */
function SecondaryMarker({ row }: { row: OverviewRow }) {
  if (row.status) {
    return (
      <span
        className={cn("flex shrink-0", toneTextClass[row.status.tone])}
        data-slot="overview-status"
        data-tone={row.status.tone}
        title={row.status.label}
      >
        <StatusIcon kind={row.status.kind} />
        <span className="sr-only">{row.status.label}</span>
      </span>
    )
  }

  return row.remaining ? (
    <span
      className={cn("flex shrink-0", toneTextClass.neutral)}
      data-slot="overview-distance"
      title={row.remaining}
    >
      <Flag aria-hidden size={14} weight="bold" />
    </span>
  ) : null
}

/** A fixed-height row, so tiles side by side stay aligned: the pace gauge, else the status in its tone, else nothing. */
function SecondaryGauge({ row }: { row: OverviewRow }) {
  const { pace, status } = row

  return (
    <span className="flex h-4 items-center">
      {pace ? (
        <PaceGauge position={pace.position} tone={status?.tone ?? "neutral"} />
      ) : status ? (
        <span
          aria-hidden
          className={cn("text-xs font-medium", toneTextClass[status.tone])}
        >
          {status.label}
        </span>
      ) : null}
    </span>
  )
}

function SecondaryLabel({ row }: { row: OverviewRow }) {
  return (
    <span className="flex items-center gap-1 text-xs text-muted-foreground">
      <SecondaryMarker row={row} />
      {row.label}
    </span>
  )
}

/** Body fat, muscle and waist as tiles side by side; a lone goal is one wide row instead of a stretched tile. */
function SecondaryTiles({ rows }: { rows: OverviewRow[] }) {
  if (rows.length === 0) {
    return null
  }

  if (rows.length === 1) {
    const [row] = rows

    return (
      <div
        className="flex items-center gap-3 rounded-lg bg-muted/40 p-3"
        data-slot="overview-secondary"
      >
        <div className="grid flex-1 gap-1">
          <SecondaryLabel row={row} />
          <span className="tabular-nums">
            <span className="text-base font-medium">{row.average}</span>{" "}
            <span className="text-xs text-muted-foreground">
              {row.targetLabel}
            </span>
          </span>
        </div>
        <span className="w-field">
          <SecondaryGauge row={row} />
        </span>
      </div>
    )
  }

  return (
    <div
      className={cn(
        "grid gap-2",
        rows.length === 2 ? "grid-cols-2" : "grid-cols-3",
      )}
    >
      {rows.map((row) => (
        <div
          className="grid content-start gap-2 rounded-lg bg-muted/40 p-2"
          data-slot="overview-secondary"
          key={row.metric}
        >
          <SecondaryLabel row={row} />
          <span className="tabular-nums">
            <span className="text-base font-medium">{row.average}</span>{" "}
            <span className="text-xs text-muted-foreground">{row.unit}</span>
          </span>
          <SecondaryGauge row={row} />
          <span className="text-xs text-muted-foreground">
            {row.targetLabel}
          </span>
        </div>
      ))}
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
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            {t("overview.title")}
          </span>
          {overview?.legend ? (
            <OverviewLegendDialog
              hasSecondary={overview.secondary.length > 0}
              legend={overview.legend}
              row={overview.weight}
            />
          ) : null}
        </div>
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
          <div className="grid gap-4 border-t border-border pt-3">
            <WeightGoal row={overview.weight} />
            <SecondaryTiles rows={overview.secondary} />
          </div>
        )}
      </section>
    </Card>
  )
}
