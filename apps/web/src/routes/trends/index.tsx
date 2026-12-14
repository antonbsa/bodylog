import { useState } from "react"

import { useLanguage } from "@/hooks/use-language"
import { formatApiErrorMessage } from "@/lib/error-text"
import { useGoalHistory } from "@/hooks/use-goal"
import { useTrends } from "@/hooks/use-measurements"
import { useRefreshOnResume } from "@/hooks/use-refresh-on-resume"
import {
  formatDayMonth,
  formatWeekRange,
  getTodayIsoDate,
} from "@/lib/date-format"
import type { JointKey } from "@contracts/measurements"
import { getGoalLine } from "@/routes/trends/lib/goal-line"
import { formatFixed } from "@/lib/number-format"
import {
  JOINT_PAIN_SELECTION,
  MIN_TREND_POINTS,
  TREND_PERIODS,
  getMetricPoints,
  getPeriodAverage,
  getRecordedJoints,
  getSelectionMetricKey,
  getTrendMetric,
  getTrendWindow,
  getWeeklyAverages,
  getWindowChip,
  hasUnitChoice,
  type TrendSelection,
  type TrendPeriod,
  type TrendUnit,
} from "@/routes/trends/lib/trend-metrics"
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown"
import { Card } from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control"
import { cn } from "@/lib/utils"
import { Button } from "@/components/busy-button"
import { useSessionUser } from "@/hooks/use-session-user"
import { useUnits } from "@/hooks/use-units"
import {
  enabledMeasurementFields,
  isMetricShown,
} from "@/lib/measurement-fields"
import { Skeleton } from "@/components/skeleton"
import { PageTitle } from "@/components/page-title"
import { VariationBadge } from "@/components/variation-badge"
import { TrendChart } from "@/routes/trends/components/trend-chart"
import { TrendMetricSheet } from "@/routes/trends/components/trend-metric-sheet"

export function TrendsScreen() {
  const { language, t } = useLanguage()
  const [selected, setSelection] = useState<TrendSelection>("weightKg")
  const [selectedJoint, setJoint] = useState<JointKey>()
  const enabledFields = enabledMeasurementFields(useSessionUser().data)
  const query = useTrends()
  // The line is secondary to the data: while loading or after a failure the chart shows without it
  const goalQuery = useGoalHistory()
  const points = query.data?.points
  const recordedJoints = getRecordedJoints(points)
  // A metric hidden after it was picked, or a joint pain group left without records, falls back to weight.
  const selection =
    isMetricShown(enabledFields, selected) &&
    (selected !== JOINT_PAIN_SELECTION || recordedJoints.length > 0)
      ? selected
      : "weightKg"
  // The first joint with a level is the default, and replaces one whose records are gone.
  const joint =
    selectedJoint && recordedJoints.includes(selectedJoint)
      ? selectedJoint
      : recordedJoints[0]
  const metricKey = getSelectionMetricKey(selection, joint)
  const [unit, setUnit] = useState<TrendUnit>("%")
  const [period, setPeriod] = useState<TrendPeriod>("30")

  useRefreshOnResume(() => {
    query.refetch()
    goalQuery.refetch()
  })

  const units = useUnits()
  const metric = getTrendMetric(metricKey, unit, units)
  const metricPoints = points
    ? getMetricPoints(points, metric.key, unit, units)
    : []
  const window = getTrendWindow(metricPoints, period, getTodayIsoDate())
  const hasEnough = window.points.length >= MIN_TREND_POINTS
  const weeks = hasEnough ? getWeeklyAverages(window.points, window.start) : []
  const chip = getWindowChip(language, weeks, metric)
  const goalLine = getGoalLine(
    goalQuery.data ?? [],
    metric.key,
    unit,
    window.start,
    window.end,
    units,
  )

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

        {selection === JOINT_PAIN_SELECTION ? (
          <Select
            onValueChange={(value) => setJoint(value as JointKey)}
            value={joint}
          >
            <SelectTrigger aria-label={t("trends.joint")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {recordedJoints.map((item) => (
                <SelectItem key={item} value={item}>
                  {t(`joint.${item}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}

        {hasUnitChoice(metricKey) ? (
          <SegmentedControl
            aria-label={t("trends.unit")}
            onValueChange={(value) => setUnit(value as TrendUnit)}
            value={unit}
          >
            {(["%", "mass"] as const).map((item) => (
              <SegmentedControlItem key={item} value={item}>
                {item === "mass" ? units.weight : item}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        ) : null}

        <SegmentedControl
          aria-label={t("trends.period")}
          onValueChange={(value) => setPeriod(value as TrendPeriod)}
          value={period}
        >
          {TREND_PERIODS.map((item) => (
            <SegmentedControlItem key={item.value} value={item.value}>
              {t(item.labelKey)}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>

        {points === undefined ? (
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
              {query.isError ? (
                <div
                  className="grid justify-items-start gap-3 text-base"
                  role="alert"
                >
                  <p>{formatApiErrorMessage(language, query.error)}</p>
                  <Button
                    onClick={() => query.refetch()}
                    type="button"
                    variant="secondary"
                  >
                    {t("common.retry")}
                  </Button>
                </div>
              ) : (
                <>
                  <Skeleton className="mb-4 h-8" />
                  <Skeleton className="min-h-chart flex-1" />
                </>
              )}
            </section>
          </Card>
        ) : !hasEnough ? (
          <Card
            aria-label={t("trends.card.notEnough")}
            asChild
            className="py-4"
          >
            <section>
              <div className="grid h-chart place-items-center px-3 text-center text-base text-muted-foreground">
                <div>
                  {t("trends.notEnough")}
                  {window.firstDate ? (
                    <>
                      <br />
                      <span className="text-sm">
                        {t("trends.notEnough.since", {
                          date: formatDayMonth(language, window.firstDate),
                          metric: metric.label(t),
                        })}
                      </span>
                    </>
                  ) : null}
                </div>
              </div>
            </section>
          </Card>
        ) : (
          <>
            <Card
              aria-label={t("trends.card.summary")}
              asChild
              className="py-4"
            >
              <section>
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <span className="mb-1 block text-xs text-muted-foreground">
                      {t("trends.periodAverage")}
                    </span>
                    <span className="text-2xl font-semibold tracking-tight">
                      <span className="tabular-nums">
                        {formatFixed(
                          language,
                          getPeriodAverage(window.points),
                          metric.decimals,
                        )}
                      </span>
                      <span className="ml-1 text-xs font-medium text-muted-foreground">
                        {metric.unit}
                      </span>
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="mb-1 block text-xs text-muted-foreground">
                      {t("trends.firstVsLast")}
                    </span>
                    <VariationBadge chip={chip} />
                  </div>
                </div>
              </section>
            </Card>

            <Card aria-label={t("trends.card.chart")} asChild className="py-4">
              <section>
                <TrendChart
                  end={window.end}
                  goalLine={goalLine}
                  key={`${metric.key}-${unit}-${period}`}
                  metric={metric}
                  points={window.points}
                  start={window.start}
                  weeks={weeks}
                />
                {window.clipped && window.firstDate ? (
                  <p className="mt-3 text-xs text-muted-foreground">
                    {t("trends.clipped", {
                      date: formatDayMonth(language, window.firstDate),
                      metric: metric.label(t),
                    })}
                  </p>
                ) : null}
              </section>
            </Card>

            <Card data-slot="weekly-table">
              <Collapsible>
                <CollapsibleTrigger className="group flex min-h-tap w-full items-center justify-between px-1 text-sm text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                  {t("trends.table.toggle")}
                  <CaretDown
                    aria-hidden="true"
                    className="transition-transform group-data-open:rotate-180 motion-reduce:transition-none"
                    size={16}
                    weight="bold"
                  />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr>
                        <th className={cn(cellClass, headClass)} scope="col">
                          {t("trends.table.week")}
                        </th>
                        <th className={cn(cellClass, headClass)} scope="col">
                          {t("trends.table.average")}
                        </th>
                        <th className={cn(cellClass, headClass)} scope="col">
                          {t("trends.table.days")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...weeks].reverse().map((week) => (
                        <tr key={week.weekStartDate}>
                          <th
                            className={cn(cellClass, "font-normal")}
                            scope="row"
                          >
                            {formatWeekRange(
                              language,
                              week.weekStartDate,
                              week.weekEndDate,
                            )}
                          </th>
                          <td className={cn(cellClass, "tabular-nums")}>
                            {formatFixed(
                              language,
                              week.average,
                              metric.decimals,
                            )}{" "}
                            {metric.unit}
                          </td>
                          <td className={cn(cellClass, "tabular-nums")}>
                            {week.count}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CollapsibleContent>
              </Collapsible>
            </Card>
          </>
        )}
      </div>
    </>
  )
}

const cellClass = "border-t border-border px-1 py-2 text-right first:text-left"
const headClass = "font-medium text-muted-foreground"
