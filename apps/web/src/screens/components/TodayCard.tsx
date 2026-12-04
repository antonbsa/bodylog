import type { ReactNode } from "react"
import { useLocation } from "react-router"

import { Card } from "@/components/ui/card"
import { Button } from "../../components/Button"
import { Skeleton } from "../../components/Skeleton"
import { useSessionUser } from "../../hooks/useSessionUser"
import { useRefreshOnResume } from "../../hooks/useRefreshOnResume"
import { useTabNavigate } from "../../hooks/useTabNavigate"
import { useTodayRecord } from "../../hooks/useTodayRecord"
import { formatDayLabel } from "../../utils/date-format"
import {
  enabledMeasurementFields,
  filterShownMetrics,
} from "../../utils/measurement-fields"
import { formatOneDecimal } from "../../utils/number-format"
import type { OptionalMeasurementField } from "../../../../../types/auth"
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

const MINI_VALUES: Array<{
  decimals: 0 | 1
  key: Exclude<
    OptionalMeasurementField,
    "alcohol" | "energy" | "jointPain" | "notes" | "offProtocol" | "sick"
  >
  label: string
  unit: string
}> = [
  { decimals: 1, key: "bodyFatPercentage", label: "Gordura", unit: "%" },
  { decimals: 1, key: "musclePercentage", label: "Músculo", unit: "%" },
  {
    decimals: 0,
    key: "restingMetabolismKcal",
    label: "Metabolismo",
    unit: "kcal",
  },
  { decimals: 1, key: "waistCm", label: "Cintura", unit: "cm" },
  { decimals: 1, key: "sleepHours", label: "Sono", unit: "h" },
  { decimals: 0, key: "disposition", label: "Disposição", unit: "/5" },
]

function TodayGrid({
  loading,
  measurement,
}: {
  loading: boolean
  measurement: Measurement | null
}) {
  const minis = filterShownMetrics(
    MINI_VALUES,
    enabledMeasurementFields(useSessionUser().data),
  )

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
      {minis.length > 0 ? (
        <div className="grid grid-cols-3 gap-x-2 gap-y-3 border-t border-border pt-3">
          {minis.map((mini) => (
            <MiniValue
              decimals={mini.decimals}
              key={mini.key}
              label={mini.label}
              loading={loading}
              unit={mini.unit}
              value={measurement?.[mini.key] ?? null}
            />
          ))}
        </div>
      ) : null}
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
