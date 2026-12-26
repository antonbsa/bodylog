import type { TrackMode } from "@/routes/home/lib/track-geometry"

/** A row's height, the same while it loads. */
export const trackHeightClass: Record<TrackMode, string> = {
  dim: "h-control",
  open: "h-track-open",
  row: "h-track",
}
