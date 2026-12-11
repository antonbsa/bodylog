import { useEffect } from "react"

import { clearReminderOnceLogged } from "@/routes/home/daily-reminder"
import { useSevenDayRecords } from "@/routes/home/use-seven-day-records"

/** Clears the daily reminder's leftovers whenever the 7-day records show today logged. */
export function useClearDailyReminder(today: string) {
  const { data: records } = useSevenDayRecords(today)

  useEffect(() => {
    if (records) {
      clearReminderOnceLogged(records, today)
    }
  }, [records, today])
}
