import { Flag } from "@phosphor-icons/react/dist/csr/Flag"
import { Note } from "@phosphor-icons/react/dist/csr/Note"
import { Thermometer } from "@phosphor-icons/react/dist/csr/Thermometer"
import { CloudArrowUp } from "@phosphor-icons/react/dist/csr/CloudArrowUp"
import { Trash } from "@phosphor-icons/react/dist/csr/Trash"
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle"

import { useLanguage } from "@/hooks/use-language"
import { useUnits } from "@/hooks/use-units"
import { Skeleton } from "@/components/skeleton"
import { formatRowDate } from "@/lib/date-format"
import { toDisplayValueOrNull } from "@/lib/units"
import { cn } from "@/lib/utils"
import { HistoryValue } from "@/routes/history/components/history-value"
import type {
  DateColumn,
  HistoryColumn,
  HistoryFlag,
  HistoryLayout,
} from "@/routes/history/lib/history-columns"
import type { MarkedMeasurement } from "@/lib/outbox-overlay"

type HistoryMeasurement = MarkedMeasurement

const MARKER_ICON_SIZE = 16
const STACKED_FLAG_ICON_SIZE = 12

const FLAG_ICONS = { offProtocol: Flag, sick: Thermometer }

/** One day: a button that opens it for editing. */
const rowClass =
  "min-h-control w-full items-center rounded-md px-4 text-left text-base"

const PENDING_MARKS = {
  delete: { Icon: Trash, labelKey: "sync.pendingDelete" },
  failed: { Icon: WarningCircle, labelKey: "sync.failedMark" },
  save: { Icon: CloudArrowUp, labelKey: "sync.pendingSave" },
} as const

/** Shows that the day is a change from the outbox: waiting to sync, waiting to be deleted, or not synced. */
function PendingMarkIcon({
  mark,
}: {
  mark: NonNullable<MarkedMeasurement["pending"]>
}) {
  const { t } = useLanguage()
  const { Icon, labelKey } = PENDING_MARKS[mark]

  return (
    <span
      className="ml-1 inline-block align-middle"
      data-slot="pending-mark"
      data-mark={mark}
      title={t(labelKey)}
    >
      <Icon aria-hidden size={STACKED_FLAG_ICON_SIZE} />
      <span className="sr-only">{t(labelKey)}</span>
    </span>
  )
}

/** Day with the weekday under it; a note shows as a dot and a flag as a small icon, with labels kept for screen readers. */
function StackedDate({
  column,
  measurement,
}: {
  column: DateColumn
  measurement: HistoryMeasurement
}) {
  const { language, t } = useLanguage()
  const [weekday, dayMonth] = formatRowDate(language, measurement.date).split(
    " ",
  )
  const hasNotes = column.showNotes && Boolean(measurement.notes)

  return (
    <span className="relative text-left text-xs leading-tight font-medium whitespace-nowrap text-foreground">
      {dayMonth}
      <small className="block text-xs font-normal text-muted-foreground">
        {weekday}
        {measurement.pending ? (
          <PendingMarkIcon mark={measurement.pending} />
        ) : null}
        {hasNotes ? (
          <>
            <i
              aria-hidden
              className="ml-1 inline-block size-1 rounded-full bg-muted-foreground"
              data-slot="note-dot"
            />
            <span className="sr-only">{t("history.hasNote")}</span>
          </>
        ) : null}
        {column.flags
          .filter((flag) => measurement[flag.key])
          .map(({ key, labelKey }) => {
            const Icon = FLAG_ICONS[key]

            return (
              <span className="ml-px inline-block align-middle" key={labelKey}>
                <Icon aria-hidden size={STACKED_FLAG_ICON_SIZE} />
                <span className="sr-only">{t(labelKey)}</span>
              </span>
            )
          })}
      </small>
    </span>
  )
}

function Markers({
  flags,
  measurement,
  showNotes,
}: {
  flags: readonly HistoryFlag[]
  measurement: HistoryMeasurement
  showNotes: boolean
}) {
  const { t } = useLanguage()

  return (
    <span className="grid auto-cols-fr grid-flow-col items-center text-muted-foreground">
      {showNotes ? (
        <span className="grid place-items-center">
          {measurement.notes ? (
            <>
              <Note aria-hidden size={MARKER_ICON_SIZE} />
              <span className="sr-only">{t("history.hasNote")}</span>
            </>
          ) : null}
        </span>
      ) : null}
      {flags.map(({ key, labelKey }) => {
        const Icon = FLAG_ICONS[key]

        return (
          <span className="grid place-items-center" key={key}>
            {measurement[key] ? (
              <>
                <Icon aria-hidden size={MARKER_ICON_SIZE} />
                <span className="sr-only">{t(labelKey)}</span>
              </>
            ) : null}
          </span>
        )
      })}
    </span>
  )
}

function DayCell({
  column,
  measurement,
}: {
  column: HistoryColumn
  measurement: HistoryMeasurement
}) {
  const { language } = useLanguage()
  const units = useUnits()

  if (column.type === "date") {
    return column.layout === "stacked" ? (
      <StackedDate column={column} measurement={measurement} />
    ) : (
      <span className="text-sm text-muted-foreground tabular-nums">
        {formatRowDate(language, measurement.date)}
        {measurement.pending ? (
          <PendingMarkIcon mark={measurement.pending} />
        ) : null}
      </span>
    )
  }

  if (column.type === "markers") {
    return (
      <Markers
        flags={column.flags}
        measurement={measurement}
        showNotes={column.showNotes}
      />
    )
  }

  return (
    <HistoryValue
      bold={column.boldDay}
      column={column}
      decimals={column.dayDecimals}
      value={toDisplayValueOrNull(column.key, measurement[column.key], units)}
    />
  )
}

/** A day of a week card, or its skeleton when `measurement` is null; both render from the same columns. */
export function HistoryRow({
  layout,
  measurement,
  onOpenDate,
}: {
  layout: HistoryLayout
  measurement: HistoryMeasurement | null
  onOpenDate?: (date: string) => void
}) {
  const className = cn(
    rowClass,
    "grid",
    layout.gapClass,
    layout.rowPadClass,
    measurement && layout.dayRowClass,
    measurement?.pending === "delete" && "opacity-50",
  )

  if (measurement === null) {
    return (
      <div
        className={className}
        data-slot="history-row"
        data-view={layout.view}
        style={layout.style}
      >
        {layout.columns.map((column) =>
          column.type === "markers" ? (
            <span key={column.key} />
          ) : (
            <Skeleton className={column.rowSkeletonClass} key={column.key} />
          ),
        )}
      </div>
    )
  }

  return (
    // eslint-disable-next-line no-restricted-syntax -- a History row is a grid of metric columns, not a shared button
    <button
      className={cn(className, "transition-colors active:bg-muted")}
      data-slot="history-row"
      data-view={layout.view}
      onClick={() => onOpenDate?.(measurement.date)}
      style={layout.style}
      type="button"
    >
      {layout.columns.map((column) => (
        <DayCell column={column} key={column.key} measurement={measurement} />
      ))}
    </button>
  )
}
