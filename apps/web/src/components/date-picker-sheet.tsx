import { useEffect, useRef, useState, type ReactNode } from "react"
import { useLanguage } from "@/hooks/use-language"
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown"
import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft"
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"
import {
  DayPicker,
  labelDayButton,
  type DayButtonProps,
} from "react-day-picker"
import { enUS } from "react-day-picker/locale/en-US"
import { es } from "react-day-picker/locale/es"
import { ptBR } from "react-day-picker/locale/pt-BR"

import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { addDays } from "@domain/date"
import { cn } from "@/lib/utils"
import { useRecordedDays } from "@/hooks/use-measurements"
import { getCalendarWeekStart } from "@/lib/calendar-week-start"
import {
  formatDayLabel,
  getMonthRange,
  parseIsoDate,
  toIsoDate,
} from "@/lib/date-format"

const DAY_PICKER_LOCALES = { en: enUS, "pt-BR": ptBR, es }

/** "past" picks a measurement or start date (up to today, marking days with a record); "future" picks a deadline (after today). */
export type CalendarRange = "past" | "future"

type DatePickerSheetProps = {
  date: string
  onDateChange: (date: string) => void
  today: string
}

/** The date label as a button that opens a calendar marking the days with a record. */
export function DatePickerSheet({
  date,
  onDateChange,
  today,
}: DatePickerSheetProps) {
  const { language, t } = useLanguage()
  return (
    <CalendarSheet
      date={date}
      onSelect={onDateChange}
      range="past"
      today={today}
      trigger={
        <button
          aria-haspopup="dialog"
          aria-label={t("calendar.openLabel", {
            date: formatDayLabel(language, date),
          })}
          className="inline-flex min-h-tap items-center justify-center gap-2 rounded-lg px-4 text-xl font-semibold tracking-tight transition-colors outline-none active:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          type="button"
        >
          {formatDayLabel(language, date)}
          <CaretDown aria-hidden="true" size={16} weight="bold" />
        </button>
      }
    />
  )
}

type CalendarSheetProps = {
  date: string | null
  /** Earliest pickable day of a "past" calendar; null for no bound. */
  minDate?: string | null
  onSelect: (date: string) => void
  range: CalendarRange
  today: string
  /** A button; the calendar opens when it is tapped. */
  trigger: ReactNode
}

/** A calendar in a bottom sheet, or a popover on wide screens, that closes on choosing a day. */
export function CalendarSheet({
  date,
  minDate = null,
  onSelect,
  range,
  today,
  trigger,
}: CalendarSheetProps) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)

  return (
    <Sheet onOpenChange={setOpen} open={open} wide="popover">
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent aria-describedby={undefined}>
        <SheetTitle className="sr-only">{t("calendar.choose")}</SheetTitle>
        <Calendar
          date={date}
          minDate={minDate}
          onSelect={(next) => {
            setOpen(false)
            onSelect(next)
          }}
          range={range}
          today={today}
        />
      </SheetContent>
    </Sheet>
  )
}

/** Styles the day by its modifiers and marks days with a record; focus follows react-day-picker's keyboard navigation; `day` is dropped so it never reaches the DOM. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function DayButton({ className, day, modifiers, ...props }: DayButtonProps) {
  const ref = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (modifiers.focused) {
      ref.current?.focus()
    }
  }, [modifiers.focused])

  return (
    <button
      {...props}
      className={cn(
        "relative inline-grid size-tap place-items-center rounded-full text-lg tabular-nums transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        !modifiers.selected && "not-disabled:active:bg-muted",
        modifiers.today && "font-semibold text-primary",
        modifiers.disabled && "text-muted-foreground opacity-40",
        modifiers.selected &&
          "bg-primary font-semibold text-primary-foreground",
        className,
      )}
      ref={ref}
    >
      {props.children}
      {modifiers.recorded ? (
        <span
          aria-hidden="true"
          className={cn(
            "absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full",
            modifiers.selected ? "bg-primary-foreground" : "bg-primary",
          )}
        />
      ) : null}
    </button>
  )
}

const navButtonClass =
  "grid size-tap place-items-center rounded-full text-primary transition-colors outline-none not-aria-disabled:active:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-disabled:opacity-30"

function Calendar({
  date,
  minDate,
  onSelect,
  range,
  today,
}: {
  date: string | null
  minDate: string | null
  onSelect: (date: string) => void
  range: CalendarRange
  today: string
}) {
  const { language, t } = useLanguage()
  const isPast = range === "past"
  const [month, setMonth] = useState(() =>
    parseIsoDate(date ?? (isPast ? today : addDays(today, 1))),
  )
  const recorded = useRecordedDays(getMonthRange(month).from, isPast)
  const todayDate = parseIsoDate(today)
  const minDay = minDate ? parseIsoDate(minDate) : null
  // Only the grid's first column follows this; weekly calculations stay Monday to Sunday.
  const weekStart = getCalendarWeekStart()

  return (
    <DayPicker
      classNames={{
        button_next: navButtonClass,
        button_previous: navButtonClass,
        caption_label: "text-lg font-semibold capitalize",
        day: "p-0 text-center",
        month_caption: "flex min-h-tap items-center pl-2",
        month_grid: "w-full border-collapse",
        months: "relative",
        nav: "absolute top-0 right-0 flex",
        weekday:
          "pt-1 pb-2 text-center text-xs font-semibold text-muted-foreground uppercase",
      }}
      components={{
        DayButton,
        Chevron: ({ orientation }) =>
          orientation === "left" ? (
            <CaretLeft aria-hidden="true" size={20} weight="bold" />
          ) : (
            <CaretRight aria-hidden="true" size={20} weight="bold" />
          ),
      }}
      disabled={
        isPast
          ? { after: todayDate, before: minDay ?? undefined }
          : { before: parseIsoDate(addDays(today, 1)) }
      }
      endMonth={isPast ? todayDate : undefined}
      startMonth={isPast ? (minDay ?? undefined) : todayDate}
      labels={{
        // The default label prefixes English "Today, " and "selected" that the locale does not translate.
        labelDayButton: (day, modifiers, options, dateLib) =>
          `${labelDayButton(day, modifiers, options, dateLib)
            .replace("Today, ", `${t("calendar.today")}, `)
            .replace(", selected", `, ${t("calendar.selected")}`)}${
            modifiers.recorded ? `, ${t("calendar.recorded")}` : ""
          }`,
      }}
      locale={DAY_PICKER_LOCALES[language]}
      mode="single"
      modifiers={{ recorded: (day) => recorded.has(toIsoDate(day)) }}
      month={month}
      onMonthChange={setMonth}
      onSelect={(day) => {
        if (day) {
          onSelect(toIsoDate(day))
        }
      }}
      selected={date ? parseIsoDate(date) : undefined}
      weekStartsOn={weekStart === "sunday" ? 0 : 1}
    />
  )
}
