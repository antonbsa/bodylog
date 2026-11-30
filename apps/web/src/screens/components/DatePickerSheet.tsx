import { useEffect, useRef, useState } from "react"
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown"
import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft"
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"
import {
  DayPicker,
  labelDayButton,
  type DayButtonProps,
} from "react-day-picker"
import { ptBR } from "react-day-picker/locale/pt-BR"

import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { useRecordedDays } from "../../hooks/useRecordedDays"
import { getCalendarWeekStart } from "../../utils/calendar-week-start"
import {
  formatDayLabel,
  getMonthRange,
  parseIsoDate,
  toIsoDate,
} from "../../utils/date-format"

type DatePickerSheetProps = {
  date: string
  onDateChange: (date: string) => void
  today: string
}

/** The date label as a button that opens a bottom-sheet calendar marking the days with a record. */
export function DatePickerSheet({
  date,
  onDateChange,
  today,
}: DatePickerSheetProps) {
  const [open, setOpen] = useState(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          aria-haspopup="dialog"
          aria-label={`Data da medida, ${formatDayLabel(date)}, abrir calendário`}
          className="inline-flex min-h-tap items-center justify-center gap-2 rounded-lg px-4 text-xl font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          type="button"
        >
          {formatDayLabel(date)}
          <CaretDown aria-hidden="true" size={16} weight="bold" />
        </button>
      </SheetTrigger>
      <SheetContent aria-describedby={undefined}>
        <SheetTitle className="sr-only">Escolher data</SheetTitle>
        <Calendar
          date={date}
          onSelect={(next) => {
            setOpen(false)
            onDateChange(next)
          }}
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
        "relative inline-grid size-tap place-items-center rounded-full text-lg tabular-nums outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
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
  "grid size-tap place-items-center text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-disabled:opacity-30"

function Calendar({
  date,
  onSelect,
  today,
}: {
  date: string
  onSelect: (date: string) => void
  today: string
}) {
  const [month, setMonth] = useState(() => parseIsoDate(date))
  const recorded = useRecordedDays(getMonthRange(month).from)
  const todayDate = parseIsoDate(today)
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
      disabled={{ after: todayDate }}
      endMonth={todayDate}
      labels={{
        // The default label prefixes English "Today, " and "selected" that the locale does not translate.
        labelDayButton: (day, modifiers, options, dateLib) =>
          `${labelDayButton(day, modifiers, options, dateLib)
            .replace("Today, ", "Hoje, ")
            .replace(", selected", ", selecionado")}${
            modifiers.recorded ? ", com medida" : ""
          }`,
      }}
      locale={ptBR}
      mode="single"
      modifiers={{ recorded: (day) => recorded.has(toIsoDate(day)) }}
      month={month}
      onMonthChange={setMonth}
      onSelect={(day) => {
        if (day) {
          onSelect(toIsoDate(day))
        }
      }}
      selected={parseIsoDate(date)}
      weekStartsOn={weekStart === "sunday" ? 0 : 1}
    />
  )
}
