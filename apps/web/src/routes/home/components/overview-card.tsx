import { useLanguage } from "@/hooks/use-language"
import { Flag } from "@phosphor-icons/react/dist/csr/Flag"
import { Link, useLocation } from "react-router"

import { Card } from "@/components/ui/card"
import { linkClass } from "@/components/shell/auth-shell"
import { cn } from "@/lib/utils"
import { formatApiErrorMessage } from "@/lib/error-text"
import { Button } from "@/components/busy-button"
import { MetricIcon } from "@/components/metric-icon"
import { LoadError } from "@/components/load-error"
import { Skeleton } from "@/components/skeleton"
import { useGoal } from "@/hooks/use-goal"
import { useRefreshOnResume } from "@/hooks/use-refresh-on-resume"
import { useSevenDayRecords } from "@/hooks/use-measurements"
import { useTabNavigate } from "@/hooks/use-tab-navigate"
import { useLoadedFade } from "@/hooks/use-loaded-fade"
import { useUnits } from "@/hooks/use-units"
import {
  buildOverview,
  OVERVIEW_CATALOG_KEYS,
  OVERVIEW_MISSING,
  type OverviewRow,
} from "@/routes/home/lib/overview"
import { OverviewLegendDialog } from "@/routes/home/components/overview-legend"
import {
  PaceGauge,
  StatusIcon,
  StatusPill,
  TrackBar,
  TrackEnds,
} from "@/routes/home/components/overview-track"
import { toneTextClass } from "@/components/tone-class"
import { SectionTitle } from "@/components/section-title"

/** Weight's bar, window and ends, or the Manter band's caption. */
function Track({ row }: { row: OverviewRow }) {
  const { status, track } = row

  if (!track) {
    return null
  }

  return (
    <div className="grid gap-2">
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

/** The icon before the average: the row's status, a neutral flag while it only has a distance to go, or nothing. */
function SecondaryMarker({ row }: { row: OverviewRow }) {
  if (row.status) {
    return (
      <span
        className={cn(
          "flex h-6 shrink-0 items-center",
          toneTextClass[row.status.tone],
        )}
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
      className={cn("flex h-6 shrink-0 items-center", toneTextClass.neutral)}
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
    <span className="flex items-start gap-1 text-xs text-muted-foreground">
      <MetricIcon metric={OVERVIEW_CATALOG_KEYS[row.metric]} size={14} />
      {row.label}
    </span>
  )
}

/** The status icon and the average, with a small note after it. */
function SecondaryAverage({
  note,
  row,
}: {
  note: string | null
  row: OverviewRow
}) {
  return (
    <span className="flex items-start gap-1">
      <SecondaryMarker row={row} />
      <span className="tabular-nums">
        <span className="text-base font-medium">{row.average}</span>{" "}
        <span className="text-xs text-muted-foreground">{note}</span>
      </span>
    </span>
  )
}

/** Body fat, muscle and waist as tiles side by side, sharing their rows so a line that wraps in one keeps the gauges level; a lone goal is one wide row instead of a stretched tile. */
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
          <SecondaryAverage note={row.targetLabel} row={row} />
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
        "grid gap-1 xs:gap-2",
        rows.length === 2 ? "grid-cols-2" : "grid-cols-3",
      )}
    >
      {rows.map((row) => (
        <div
          className="row-span-4 grid grid-rows-subgrid gap-2 rounded-lg bg-muted/40 px-1 py-2 xs:px-2"
          data-slot="overview-secondary"
          key={row.metric}
        >
          <SecondaryLabel row={row} />
          <SecondaryAverage note={row.unit} row={row} />
          <SecondaryGauge row={row} />
          <span className="text-xs text-muted-foreground">
            {row.targetLabelNoUnit}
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
  const { navigate, replace } = useTabNavigate()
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
  const loadedFade = useLoadedFade(loading)
  const overview =
    records.data && goal.data
      ? buildOverview(language, records.data, goal.data.goal, today, units)
      : null

  return (
    <Card
      aria-busy={loading}
      aria-label={t("overview.title")}
      asChild
      className={cn("py-4", loadedFade)}
    >
      <section>
        <div className="flex items-center justify-between">
          <SectionTitle inCard>{t("overview.title")}</SectionTitle>
          {overview?.weight.slack && !overview.emptyAccount ? (
            <OverviewLegendDialog
              hasSecondary={overview.secondary.length > 0}
              legend={overview.legend}
              rows={[overview.weight, ...overview.secondary]}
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
          <LoadError
            className="border-t border-border pt-3"
            message={formatApiErrorMessage(language, failure)}
            onRetry={reload}
          />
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
            <Link
              className={cn(linkClass, "flex min-h-tap items-center text-sm")}
              replace={replace}
              to="/meta"
            >
              {t("overview.setGoal")}
            </Link>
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
