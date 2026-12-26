import { useState } from "react"

import { useLanguage } from "@/hooks/use-language"
import { formatApiErrorMessage } from "@/lib/error-text"
import { useGoalHistory } from "@/hooks/use-goal"
import { useTrends } from "@/hooks/use-measurements"
import { useRefreshOnResume } from "@/hooks/use-refresh-on-resume"
import type { JointKey } from "@contracts/measurements"
import { isEventMetricKey } from "@domain/event-metrics"
import { ALL_JOINTS } from "@/routes/trends/lib/event-bars"
import {
  TREND_PERIODS,
  getRecordedJoints,
  hasUnitChoice,
  type TrendSelection,
  type TrendPeriod,
  type TrendUnit,
} from "@/routes/trends/lib/trend-metrics"
import { Card } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { LoadError } from "@/components/load-error"
import { useSessionUser } from "@/hooks/use-session-user"
import { useLoadedFade } from "@/hooks/use-loaded-fade"
import { useUnits } from "@/hooks/use-units"
import {
  enabledMeasurementFields,
  isMetricShown,
} from "@/lib/measurement-fields"
import { Skeleton } from "@/components/skeleton"
import { PageTitle } from "@/components/page-title"
import { ChoiceControl } from "@/routes/trends/components/choice-control"
import { EventTrend } from "@/routes/trends/components/event-trend"
import { LineTrend } from "@/routes/trends/components/line-trend"
import { getTrendsState } from "@/routes/trends/lib/trends-state"
import { TrendMetricSheet } from "@/routes/trends/components/trend-metric-sheet"

const UNIT_OPTIONS = ["%", "mass"] as const satisfies readonly TrendUnit[]

export function TrendsScreen() {
  const { language, t } = useLanguage()
  const [selected, setSelection] = useState<TrendSelection>("weightKg")
  const [selectedJoint, setJoint] = useState<JointKey | typeof ALL_JOINTS>(
    ALL_JOINTS,
  )
  const enabledFields = enabledMeasurementFields(useSessionUser().data)
  const query = useTrends()
  // The line is secondary to the data: while loading or after a failure the chart shows without it
  const goalQuery = useGoalHistory()
  const points = query.data?.points
  const recordedJoints = getRecordedJoints(points)
  // A metric hidden after it was picked falls back to weight.
  const selection = isMetricShown(enabledFields, selected)
    ? selected
    : "weightKg"
  // A joint whose records are gone falls back to all of them.
  const joint =
    selectedJoint !== ALL_JOINTS && recordedJoints.includes(selectedJoint)
      ? selectedJoint
      : ALL_JOINTS
  const [unit, setUnit] = useState<TrendUnit>("%")
  const [period, setPeriod] = useState<TrendPeriod>("30")

  useRefreshOnResume(() => {
    query.refetch()
    goalQuery.refetch()
  })

  const units = useUnits()
  const state = getTrendsState({
    hasPoints: points !== undefined,
    isError: query.isError,
  })
  const loadedFade = useLoadedFade(state === "loading")

  function renderBody() {
    switch (state) {
      case "loading":
      case "error":
        return (
          <Card
            aria-busy={!query.isError}
            aria-label={t("trends.card.trend")}
            asChild
            className={cn(
              "min-h-trend py-4",
              !query.isError && "flex flex-col",
            )}
          >
            <section>
              {state === "error" ? (
                <LoadError
                  message={formatApiErrorMessage(language, query.error)}
                  onRetry={() => query.refetch()}
                />
              ) : (
                <>
                  <Skeleton className="mb-4 h-8" />
                  <Skeleton className="min-h-chart flex-1" />
                </>
              )}
            </section>
          </Card>
        )
      case "ready":
        return isEventMetricKey(selection) ? (
          <EventTrend
            joint={joint}
            loadedFade={loadedFade}
            metricKey={selection}
            period={period}
            points={points ?? []}
          />
        ) : (
          <LineTrend
            goals={goalQuery.data ?? []}
            loadedFade={loadedFade}
            metricKey={selection}
            period={period}
            points={points ?? []}
            unit={unit}
          />
        )
    }
  }

  return (
    <>
      <PageTitle>{t("trends.title")}</PageTitle>

      <div className="grid gap-3">
        <TrendMetricSheet
          enabledFields={enabledFields}
          onSelect={setSelection}
          points={points}
          selection={selection}
          unit={unit}
        />

        {selection === "jointPain" && recordedJoints.length > 0 ? (
          <Select
            onValueChange={(value) =>
              setJoint(
                recordedJoints.find((item) => item === value) ?? ALL_JOINTS,
              )
            }
            value={joint}
          >
            <SelectTrigger aria-label={t("trends.joint")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_JOINTS}>
                {t("trends.allJoints")}
              </SelectItem>
              {recordedJoints.map((item) => (
                <SelectItem key={item} value={item}>
                  {t(`joint.${item}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}

        {hasUnitChoice(selection) ? (
          <ChoiceControl
            label={t("trends.unit")}
            onChange={setUnit}
            options={UNIT_OPTIONS.map((item) => ({
              label: item === "mass" ? units.weight : item,
              value: item,
            }))}
            value={unit}
          />
        ) : null}

        <ChoiceControl
          label={t("trends.period")}
          onChange={setPeriod}
          options={TREND_PERIODS.map((item) => ({
            label: t(item.labelKey),
            value: item.value,
          }))}
          value={period}
        />

        {renderBody()}
      </div>
    </>
  )
}
