/** `row` when no metric is expanded, `dim` while another one is. */
export type TrackMode = "dim" | "open" | "row"

/** Chart heights, the same as the row heights in tokens.css. */
export const TRACK_HEIGHT: Record<TrackMode, number> = {
  dim: 48,
  open: 264,
  row: 72,
}

/** Room beside the plot: the scale is on the right, next to today. */
export const PLOT_LEFT = 10
export const PLOT_RIGHT = 52

/** Narrower than any wide chart; only used until the first layout. */
export const FALLBACK_CHART_WIDTH = 480

export function plotX(width: number, fraction: number): number {
  return PLOT_LEFT + fraction * (width - PLOT_LEFT - PLOT_RIGHT)
}

/** Where along the axis a pixel of the chart is. */
export function plotFraction(width: number, x: number): number {
  return (x - PLOT_LEFT) / (width - PLOT_LEFT - PLOT_RIGHT)
}
