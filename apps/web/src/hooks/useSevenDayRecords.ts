import { useQuery } from "@tanstack/react-query"

import { listMeasurements } from "../api/measurements"
import { queryKeys } from "../api/queryKeys"

/** One record per date, so the last 7 records up to `today` hold every record of the 7-day window; an empty list means the account has no record at all. */
export function useSevenDayRecords(today: string) {
  return useQuery({
    queryFn: () => listMeasurements({ limit: 7, to: today }),
    queryKey: queryKeys.sevenDays(today),
  })
}
