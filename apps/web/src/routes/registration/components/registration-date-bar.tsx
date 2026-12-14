import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft"
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"

import { addDays } from "@domain/date"
import { useLanguage } from "@/hooks/use-language"
import { DatePickerSheet } from "@/components/date-picker-sheet"

type RegistrationDateBarProps = {
  date: string
  onDateChange: (date: string) => void
  today: string
}

const arrowClass =
  "grid size-tap shrink-0 place-items-center rounded-full border border-border bg-card text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-30"

export function RegistrationDateBar({
  date,
  onDateChange,
  today,
}: RegistrationDateBarProps) {
  const { t } = useLanguage()

  return (
    <div className="flex items-center justify-between">
      <button
        aria-label={t("entry.date.previous")}
        className={arrowClass}
        onClick={() => onDateChange(addDays(date, -1))}
        type="button"
      >
        <CaretLeft aria-hidden="true" size={22} weight="bold" />
      </button>
      <DatePickerSheet date={date} onDateChange={onDateChange} today={today} />
      <button
        aria-label={t("entry.date.next")}
        className={arrowClass}
        disabled={date >= today}
        onClick={() => onDateChange(addDays(date, 1))}
        type="button"
      >
        <CaretRight aria-hidden="true" size={22} weight="bold" />
      </button>
    </div>
  )
}
