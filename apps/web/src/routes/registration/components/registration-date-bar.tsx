import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft"
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"

import { addDays } from "@domain/date"
import { useLanguage } from "@/hooks/use-language"
import { DatePickerSheet } from "@/components/date-picker-sheet"
import { IconButton } from "@/components/ui/icon-button"

type RegistrationDateBarProps = {
  date: string
  onDateChange: (date: string) => void
  today: string
}

export function RegistrationDateBar({
  date,
  onDateChange,
  today,
}: RegistrationDateBarProps) {
  const { t } = useLanguage()

  return (
    <div className="flex items-center justify-between">
      <IconButton
        aria-label={t("entry.date.previous")}
        onClick={() => onDateChange(addDays(date, -1))}
        variant="outline"
      >
        <CaretLeft aria-hidden="true" weight="bold" />
      </IconButton>
      <DatePickerSheet date={date} onDateChange={onDateChange} today={today} />
      <IconButton
        aria-label={t("entry.date.next")}
        disabled={date >= today}
        onClick={() => onDateChange(addDays(date, 1))}
        variant="outline"
      >
        <CaretRight aria-hidden="true" weight="bold" />
      </IconButton>
    </div>
  )
}
