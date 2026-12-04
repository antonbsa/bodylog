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
import type { GoalTone } from "../../utils/goal-tone"
import {
  buildOverview,
  OVERVIEW_MISSING,
  type OverviewRow,
} from "../../utils/overview"

const toneClass: Record<GoalTone, string> = {
  away: "text-warning",
  neutral: "text-muted-foreground",
  toward: "text-success",
}

function Status({ row }: { row: OverviewRow }) {
  if (!row.remaining && !row.status) {
    return null
  }

  return (
    <p className="text-right text-sm text-muted-foreground">
      {row.remaining}
      {row.remaining && row.status ? " · " : null}
      {row.status ? (
        <span
          className={cn("font-medium", toneClass[row.status.tone])}
          data-slot="overview-status"
          data-tone={row.status.tone}
        >
          {row.status.label}
        </span>
      ) : null}
    </p>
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
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-muted-foreground">
                Meta {overview.weight.target}
              </span>
              <Status row={overview.weight} />
            </div>
            {overview.secondary.map((row) => (
              <div
                className="flex items-baseline justify-between gap-3"
                data-slot="overview-secondary"
                key={row.metric}
              >
                <div>
                  <span className="block text-xs text-muted-foreground">
                    {row.label} · meta {row.target}
                  </span>
                  <span className="block text-base font-medium tabular-nums">
                    {row.average}
                    {row.average === OVERVIEW_MISSING ? null : (
                      <small className="ml-1 text-xs text-muted-foreground">
                        {row.unit}
                      </small>
                    )}
                  </span>
                </div>
                <Status row={row} />
              </div>
            ))}
          </div>
        )}
      </section>
    </Card>
  )
}
