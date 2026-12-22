import { useState } from "react"

/** The class that fades content in when it replaces its skeleton; none when the data was there from the start. */
export function useLoadedFade(isLoading: boolean) {
  const [startedLoading] = useState(isLoading)

  // From half opacity, so the titles the skeleton already showed don't blink.
  return startedLoading && !isLoading
    ? "animate-in fade-in-50 duration-200"
    : undefined
}
