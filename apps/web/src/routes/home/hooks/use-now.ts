import { useEffect, useState } from "react"

import { useRefreshOnResume } from "@/hooks/use-refresh-on-resume"

const MINUTE_MS = 60_000

/** The device's time, refreshed every minute and when the app returns to the foreground, since timers stop in the background. */
export function useNow() {
  const [now, setNow] = useState(() => new Date())
  const refresh = () => setNow(new Date())

  useEffect(() => {
    const timer = setInterval(refresh, MINUTE_MS)

    return () => clearInterval(timer)
  }, [])

  useRefreshOnResume(refresh)

  return now
}
