// About one 16px pin on the legend bar, which runs roughly 290 to 360px wide.
const PIN_GAP = 0.07

/** Numbers the pins left to right and lifts a pin one lane up while it would overlap a pin already placed in its lane; lane 0 sits on the bar. A tie keeps the given order. */
export function layoutPins<T extends { at: number }>(
  pins: readonly T[],
): (T & { lane: number; n: number })[] {
  const laneEnds: number[] = []

  return [...pins]
    .sort((a, b) => a.at - b.at)
    .map((pin, index) => {
      let lane = laneEnds.findIndex((end) => pin.at - end >= PIN_GAP)
      if (lane === -1) {
        lane = laneEnds.length
      }
      laneEnds[lane] = pin.at
      return { ...pin, lane, n: index + 1 }
    })
}
