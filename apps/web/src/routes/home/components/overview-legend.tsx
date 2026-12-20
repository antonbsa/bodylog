import { Info } from "@phosphor-icons/react/dist/csr/Info"

import { Button } from "@/components/busy-button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useLanguage } from "@/hooks/use-language"
import type { GoalStatusKind } from "@contracts/goals"
import { getStatusTone } from "@/lib/goal-tone"
import type { MessageKey } from "@/lib/language"
import { layoutPins } from "@/routes/home/lib/legend-pins"
import {
  OVERVIEW_SLACK_KINDS,
  type OverviewLegend,
  type OverviewRow,
} from "@/routes/home/lib/overview"
import {
  StatusPill,
  TrackBar,
  TrackEnds,
} from "@/routes/home/components/overview-track"

type LegendStatus = Extract<
  GoalStatusKind,
  "ahead" | "behind" | "distance_only" | "on_pace" | "reached"
>

const LEGEND_STATUSES: Record<
  LegendStatus,
  { label: MessageKey; meaning: MessageKey }
> = {
  on_pace: {
    label: "overview.status.on_pace",
    meaning: "overview.legend.meaning.on_pace",
  },
  ahead: {
    label: "overview.status.ahead",
    meaning: "overview.legend.meaning.ahead",
  },
  behind: {
    label: "overview.status.behind",
    meaning: "overview.legend.meaning.behind",
  },
  reached: {
    label: "overview.status.reached",
    meaning: "overview.legend.meaning.reached",
  },
  distance_only: {
    label: "overview.status.distance_only",
    meaning: "overview.legend.meaning.distance_only",
  },
}

function Callout({ n }: { n: number }) {
  return (
    <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background">
      {n}
    </span>
  )
}

/** Info button and dialog that read the card with the user's own numbers: the weight bar with one numbered pin per element when it has a start-to-target path, and every targeted metric's accepted variation. */
export function OverviewLegendDialog({
  hasSecondary,
  legend,
  rows,
}: {
  hasSecondary: boolean
  legend: OverviewLegend | null
  /** Weight first, then the secondary targets. */
  rows: OverviewRow[]
}) {
  const { t } = useLanguage()
  const [weight] = rows
  const track = weight?.track?.kind === "path" ? weight.track : null

  const pins =
    legend && track
      ? [
          {
            at: 0,
            id: "start",
            text: t("overview.legend.start", {
              date: legend.startDate,
              value: legend.start,
            }),
          },
          {
            at: track.position,
            id: "you",
            text: t("overview.legend.you", { value: legend.current }),
          },
          ...(legend.windowPin !== null && legend.expected !== null
            ? [
                {
                  at: legend.windowPin,
                  id: "window",
                  text: t("overview.legend.window", {
                    expected: legend.expected,
                    margin: legend.margin,
                  }),
                },
              ]
            : []),
          {
            at: 1,
            id: "target",
            text: legend.deadline
              ? t("overview.legend.targetBy", {
                  date: legend.deadline,
                  value: legend.target,
                })
              : t("overview.legend.target", { value: legend.target }),
          },
        ]
      : []
  const placed = layoutPins(pins)
  const youPin = placed.find((pin) => pin.id === "you")
  const windowPin = placed.find((pin) => pin.id === "window")
  const lanes = Math.max(0, ...placed.map((pin) => pin.lane)) + 1

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          aria-label={t("overview.legend.open")}
          className="-m-2 flex size-tap items-center justify-center text-muted-foreground"
          type="button"
        >
          <Info aria-hidden size={20} weight="bold" />
        </button>
      </DialogTrigger>
      <DialogContent className="flex max-w-dialog-wide flex-col overflow-y-hidden">
        <DialogHeader>
          <DialogTitle>{t("overview.legend.title")}</DialogTitle>
          <DialogDescription>
            {t("overview.legend.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="-mr-6 grid min-h-0 flex-1 gap-6 overflow-y-auto pr-6">
          {track ? (
            <>
              {/* Inset by half a pin: the scrolling body clips the end pins otherwise */}
              <div className="grid gap-2 px-2">
                <div aria-hidden className="relative grid gap-1">
                  {Array.from({ length: lanes }, (_, lane) => (
                    <div className="h-4" key={lane} />
                  ))}
                  {/* Upper lanes first, so a lower pin covers the leader line passing behind it */}
                  {[...placed]
                    .sort((a, b) => b.lane - a.lane)
                    .map((pin) => (
                      <span
                        className="absolute -bottom-2 flex -translate-x-1/2 flex-col items-center"
                        key={pin.n}
                        style={{
                          left: `${pin.at * 100}%`,
                          top: `calc(${lanes - 1 - pin.lane} * (var(--spacing-4) + var(--spacing-1)))`,
                        }}
                      >
                        <Callout n={pin.n} />
                        <span className="flex-1 border-l border-muted-foreground" />
                      </span>
                    ))}
                </div>
                <TrackBar
                  tone={weight.status?.tone ?? "neutral"}
                  track={track}
                />
                <div className="mt-1">
                  <TrackEnds from={track.from} to={track.to} />
                </div>
              </div>

              <ol className="grid gap-2">
                {placed.map((pin) => (
                  <li className="flex gap-2" key={pin.n}>
                    <Callout n={pin.n} />
                    <span>{pin.text}</span>
                  </li>
                ))}
              </ol>
            </>
          ) : null}

          {youPin && windowPin ? (
            <div className="grid gap-2 border-t border-border pt-4">
              <p className="font-medium">
                {t("overview.legend.compare", {
                  window: windowPin.n,
                  you: youPin.n,
                })}
              </p>
              <ul className="grid gap-2">
                {(Object.keys(LEGEND_STATUSES) as LegendStatus[]).map(
                  (kind) => (
                    <li className="flex items-center gap-2" key={kind}>
                      <StatusPill
                        kind={kind}
                        label={t(LEGEND_STATUSES[kind].label)}
                        tone={getStatusTone(kind)}
                      />
                      <span className="text-muted-foreground">
                        {t(LEGEND_STATUSES[kind].meaning)}
                      </span>
                    </li>
                  ),
                )}
              </ul>
            </div>
          ) : null}

          <div className="grid gap-2 border-t border-border pt-4">
            <p className="font-medium">{t("overview.legend.slack")}</p>
            <div className="grid gap-4" data-slot="overview-slack">
              {OVERVIEW_SLACK_KINDS.map((kind) => {
                const group = rows.filter((row) => row.slack?.kind === kind)

                return group.length > 0 ? (
                  <div className="grid gap-1" key={kind}>
                    <p className="text-xs text-muted-foreground">
                      {t(`overview.slack.${kind}`)}
                    </p>
                    <ul className="divide-y divide-border">
                      {group.map((row) => (
                        <li
                          className="flex justify-between gap-3 py-2"
                          key={row.metric}
                        >
                          <span>{row.label}</span>
                          {row.slack?.amount ? (
                            <span className="font-medium tabular-nums">
                              {row.slack.amount}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null
              })}
            </div>
          </div>

          {hasSecondary ? (
            <div className="grid gap-2 border-t border-border pt-4">
              <p className="font-medium">{t("overview.legend.secondary")}</p>
              <p className="text-muted-foreground">
                {t("overview.legend.gauge")}
              </p>
              <p className="text-muted-foreground">
                {t("overview.legend.limit")}
              </p>
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              {t("common.close")}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
