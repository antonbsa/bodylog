import type { ReactNode } from "react"
import { useLocation } from "react-router"

import { Card } from "@/components/ui/card"
import { Button } from "../../components/Button"
import { Skeleton } from "../../components/Skeleton"
import { useRefreshOnResume } from "../../hooks/useRefreshOnResume"
import { useTabNavigate } from "../../hooks/useTabNavigate"
import { useTodayRecord } from "../../hooks/useTodayRecord"
import { formatDayLabel } from "../../utils/date-format"
import { formatOneDecimal } from "../../utils/number-format"
import type { Measurement } from "../../../../../types/measurements"

const MISSING = "—"

function MiniValue({
  decimals,
  label,
  loading,
  unit,
  value,
}: {
  decimals: 0 | 1
  label: string
  loading: boolean
  unit: string
  value: number | null
}) {
  return (
    <div data-slot="today-mini">
      <span className="block text-xs text-muted-foreground">{label}</span>
      <span className="block text-base font-medium tabular-nums">
        {loading ? (
          <Skeleton className="h-6 w-1/2" />
        ) : value === null ? (
          MISSING
        ) : (
          <>
            {decimals === 0
              ? String(Math.round(value))
              : formatOneDecimal(value)}
            <small className="ml-1 text-xs text-muted-foreground">{unit}</small>
          </>
        )}
      </span>
    </div>
  )
}

/** `loading` shows skeletons; a loaded measurement with null fields keeps the dashes. */
function TodayTop({
  children,
  title,
}: {
  children?: ReactNode
  title: string
}) {
  return (
    <div className="flex min-h-control items-center justify-between gap-2">
      <span className="text-sm text-muted-foreground">{title}</span>
      {children}
    </div>
  )
}

function TodayGrid({
  loading,
  measurement,
}: {
  loading: boolean
  measurement: Measurement | null
}) {
  return (
    <>
      <div className="mt-2 mb-3 flex h-control items-baseline">
        {loading ? (
          <Skeleton className="h-control w-1/3" />
        ) : (
          <>
            <span
              className="text-5xl font-semibold tracking-tight tabular-nums"
              data-slot="today-weight"
            >
              {measurement ? formatOneDecimal(measurement.weightKg) : MISSING}
            </span>
            <span className="ml-1 text-base font-medium text-muted-foreground">
              kg
            </span>
          </>
        )}
      </div>
      <div className="grid grid-cols-3 gap-x-2 gap-y-3 border-t border-border pt-3">
        <MiniValue
          loading={loading}
          decimals={1}
          label="Gordura"
          unit="%"
          value={measurement?.bodyFatPercentage ?? null}
        />
        <MiniValue
          loading={loading}
          decimals={1}
          label="Músculo"
          unit="%"
          value={measurement?.musclePercentage ?? null}
        />
        <MiniValue
          loading={loading}
          decimals={0}
          label="Metabolismo"
          unit="kcal"
          value={measurement?.restingMetabolismKcal ?? null}
        />
        <MiniValue
          loading={loading}
          decimals={1}
          label="Cintura"
          unit="cm"
          value={measurement?.waistCm ?? null}
        />
        <MiniValue
          loading={loading}
          decimals={1}
          label="Sono"
          unit="h"
          value={measurement?.sleepHours ?? null}
        />
        <MiniValue
          loading={loading}
          decimals={0}
          label="Disposição"
          unit="/5"
          value={measurement?.disposition ?? null}
        />
      </div>
    </>
  )
}

export function TodayCard({ today }: { today: string }) {
  const { error, isLoading, last, measurement, reload } = useTodayRecord(today)
  const { navigate } = useTabNavigate()
  const { pathname } = useLocation()

  useRefreshOnResume(reload)

  function openRegistration() {
    navigate(`/registro?data=${today}`, { from: pathname })
  }

  const title = `Hoje · ${formatDayLabel(today)}`

  if (error !== null || isLoading) {
    // Same grid as a filled day (values as skeletons) so the card keeps its height.
    return (
      <Card aria-busy={isLoading} aria-label="Hoje" className="py-4" asChild>
        <section>
          <TodayTop title={title} />
          {error !== null ? (
            <div
              className="grid justify-items-start gap-3 border-t border-border pt-3 text-base"
              role="alert"
            >
              <p>{error}</p>
              <Button onClick={reload} type="button" variant="secondary">
                Tentar de novo
              </Button>
            </div>
          ) : (
            <TodayGrid loading measurement={null} />
          )}
        </section>
      </Card>
    )
  }

  if (measurement === null) {
    return (
      <Card aria-label="Hoje" className="py-4" asChild>
        <section>
          <TodayTop title={title} />
          <p className="mt-2 mb-4 text-base text-muted-foreground">
            Sem medida hoje.
            {last
              ? ` Última: ${formatDayLabel(last.date)} · ${formatOneDecimal(last.weightKg)} kg.`
              : ""}
          </p>
          <Button className="w-full" onClick={openRegistration} type="button">
            Registrar hoje
          </Button>
        </section>
      </Card>
    )
  }

  return (
    <Card aria-label="Hoje" className="py-4" asChild>
      <section>
        <TodayTop title={title}>
          <Button onClick={openRegistration} type="button" variant="secondary">
            Editar
          </Button>
        </TodayTop>
        <TodayGrid loading={false} measurement={measurement} />
      </section>
    </Card>
  )
}
