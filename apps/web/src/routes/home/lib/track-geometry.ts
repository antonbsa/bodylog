/** `row` when no metric is expanded, `dim` while another one is. */
export type TrackMode = "dim" | "open" | "row"

/** Chart heights, the same as the row heights in tokens.css. */
export const TRACK_HEIGHT: Record<TrackMode, number> = {
  dim: 48,
  open: 264,
  row: 72,
}

/** The size of a chart and the room above and below its marks. */
export type TrackPlot = { bottom: number; height: number; top: number }

/** How long a row takes to grow, the `duration-200` of its transition. */
export const ROW_DURATION_MS = 200

export function blendPlots(
  from: TrackPlot,
  to: TrackPlot,
  progress: number,
): TrackPlot {
  const mix = (a: number, b: number) => a + (b - a) * progress

  return {
    bottom: mix(from.bottom, to.bottom),
    height: mix(from.height, to.height),
    top: mix(from.top, to.top),
  }
}

/** Where a fraction of the way up the plot is, in pixels of the chart. */
export function plotY(
  { bottom, height, top }: TrackPlot,
  fraction: number,
): number {
  return height - bottom - fraction * (height - top - bottom)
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
