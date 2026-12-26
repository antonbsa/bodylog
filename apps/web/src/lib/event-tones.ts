const CORNER = 4
/** Space between the levels stacked in a bar. */
export const SEGMENT_GAP = 2

const LEVEL_TONES = [
  { background: "bg-level-1", fill: "fill-level-1" },
  { background: "bg-level-2", fill: "fill-level-2" },
  { background: "bg-level-3", fill: "fill-level-3" },
  { background: "bg-level-4", fill: "fill-level-4" },
  { background: "bg-level-5", fill: "fill-level-5" },
]
const FLAG_TONE = { background: "bg-primary", fill: "fill-primary" }

/** The tone of each level, lowest first; fewer levels spread over the whole ramp. */
export function getEventTones(maxLevel: number | null) {
  return maxLevel === null
    ? [FLAG_TONE]
    : Array.from(
        { length: maxLevel },
        (_, index) =>
          LEVEL_TONES[
            Math.round((index * (LEVEL_TONES.length - 1)) / (maxLevel - 1))
          ],
      )
}

/** A bar segment, with its top corners rounded when it ends the bar. */
export function segmentPath(
  x: number,
  top: number,
  bottom: number,
  width: number,
  isTop: boolean,
): string {
  const r = isTop ? Math.min(CORNER, width / 2, bottom - top) : 0

  return `M${x},${bottom}V${top + r}q0,${-r} ${r},${-r}H${x + width - r}q${r},0 ${r},${r}V${bottom}Z`
}
