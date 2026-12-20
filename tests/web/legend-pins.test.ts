import { describe, expect, it } from "vitest"
import { layoutPins } from "../../apps/web/src/routes/home/lib/legend-pins"

const lay = (...pins: [string, number][]) =>
  layoutPins(pins.map(([id, at]) => ({ at, id }))).map(({ id, lane, n }) => [
    id,
    n,
    lane,
  ])

describe("layoutPins", () => {
  it("keeps pins that are apart on the bar's lane", () => {
    expect(
      lay(["start", 0], ["you", 0.3], ["window", 0.6], ["target", 1]),
    ).toEqual([
      ["start", 1, 0],
      ["you", 2, 0],
      ["window", 3, 0],
      ["target", 4, 0],
    ])
  })

  it("numbers the pins by where they sit, not by kind", () => {
    expect(
      lay(["start", 0], ["you", 0.7], ["window", 0.4], ["target", 1]),
    ).toEqual([
      ["start", 1, 0],
      ["window", 2, 0],
      ["you", 3, 0],
      ["target", 4, 0],
    ])
  })

  it("lifts a pin that would cover its left neighbour", () => {
    expect(
      lay(["start", 0], ["you", 0.5], ["window", 0.52], ["target", 1]),
    ).toEqual([
      ["start", 1, 0],
      ["you", 2, 0],
      ["window", 3, 1],
      ["target", 4, 0],
    ])
  })

  it("stacks a third lane when three pins crowd the target", () => {
    expect(
      lay(["start", 0], ["you", 0.96], ["window", 0.97], ["target", 1]),
    ).toEqual([
      ["start", 1, 0],
      ["you", 2, 0],
      ["window", 3, 1],
      ["target", 4, 2],
    ])
  })

  it("drops back to a free lower lane once there is room", () => {
    expect(
      lay(["start", 0], ["you", 0.02], ["window", 0.5], ["target", 1]),
    ).toEqual([
      ["start", 1, 0],
      ["you", 2, 1],
      ["window", 3, 0],
      ["target", 4, 0],
    ])
  })

  it("keeps the given order for pins at the same spot", () => {
    expect(lay(["start", 0], ["you", 0], ["target", 1])).toEqual([
      ["start", 1, 0],
      ["you", 2, 1],
      ["target", 3, 0],
    ])
  })
})
