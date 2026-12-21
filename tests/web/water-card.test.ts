import { describe, expect, it } from "vitest"

import { buildWaterCard } from "../../apps/web/src/lib/water-card"
import type { WaterContainer } from "../../contracts/water"

const bottle: WaterContainer = {
  id: "bottle",
  name: "Bottle",
  capacityMl: 500,
  isDefault: true,
}
const glass: WaterContainer = {
  id: "glass",
  name: "Glass",
  capacityMl: 250,
  isDefault: false,
}
const jug: WaterContainer = {
  id: "jug",
  name: "Jug",
  capacityMl: 1100,
  isDefault: false,
}

// Window 07:00–21:00 (840 min), target 2,800 ml: 200 ml expected per hour.
function card(totalMl: number, time: string, containers = [bottle]) {
  const [hours, minutes] = time.split(":").map(Number)

  return buildWaterCard({
    containers,
    nowMinutes: hours * 60 + minutes,
    startTime: "07:00",
    stopTime: "21:00",
    targetMl: 2800,
    totalMl,
  })
}

describe("buildWaterCard containers", () => {
  it("splits the default container from the rest, by capacity", () => {
    const { defaultContainer, otherContainers } = card(0, "08:00", [
      jug,
      glass,
      bottle,
    ])

    expect(defaultContainer?.id).toBe("bottle")
    expect(otherContainers.map((container) => container.id)).toEqual([
      "glass",
      "jug",
    ])
  })

  it("orders containers of the same capacity by name, as Settings does", () => {
    const cup = { ...glass, id: "cup", name: "Cup" }

    expect(
      card(0, "08:00", [bottle, glass, cup]).otherContainers.map(
        (container) => container.name,
      ),
    ).toEqual(["Cup", "Glass"])
  })

  it("has no other containers when there is only the default", () => {
    expect(card(0, "08:00").otherContainers).toEqual([])
  })
})

describe("buildWaterCard glass", () => {
  it("fills in proportion to the target and clamps above it", () => {
    expect(card(700, "12:00").fillRatio).toBe(0.25)
    expect(card(3500, "12:00").fillRatio).toBe(1)
  })

  it("puts the expected mark at the share of the window elapsed, 0 before it starts", () => {
    expect(card(0, "14:00").expectedRatio).toBe(0.5)
    expect(card(0, "06:00").expectedRatio).toBe(0)
    expect(card(0, "23:00").expectedRatio).toBe(1)
  })

  it("rounds the ideal amount to whole ml", () => {
    expect(card(0, "12:00").idealMl).toBe(1000)
    expect(card(0, "12:01").idealMl).toBe(1003)
    expect(card(0, "12:02").idealMl).toBe(1007)
  })
})

describe("buildWaterCard pace", () => {
  it("is on pace before the window starts", () => {
    expect(card(0, "06:00").pace.state).toBe("on_pace")
  })

  it("is on pace when the total reaches the expected amount", () => {
    expect(card(1000, "12:00").pace.state).toBe("on_pace")
  })

  it("is behind by the shortfall in ml and default containers, to one decimal", () => {
    const { pace } = card(250, "12:00")

    expect(pace).toMatchObject({
      state: "behind",
      shortfallMl: 750,
      shortfallContainers: 1.5,
    })
  })

  it("stays behind after the window ends, by the whole missing target", () => {
    expect(card(1800, "23:00").pace).toMatchObject({
      state: "behind",
      shortfallMl: 1000,
      shortfallContainers: 2,
    })
  })

  it("is reached once the total hits the target, at any time", () => {
    expect(card(2800, "06:00").pace.state).toBe("reached")
    expect(card(3000, "23:00").pace.state).toBe("reached")
  })
})
