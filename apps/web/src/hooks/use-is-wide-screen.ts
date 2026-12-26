import { useMediaQuery } from "@/hooks/use-media-query"

/** Whether the viewport has room for the wide layout: by width alone, so a tablet in landscape gets it too (ADR 0074). */
export function useIsWideScreen(): boolean {
  return useMediaQuery("(min-width: 1024px)")
}
