import { describe, expect, it } from "vitest"

import {
  containerChoices,
  sortByCapacity,
} from "../../apps/web/src/lib/water-containers"
import type { WaterContainer } from "../../contracts/water"

function container(
  id: string,
  name: string,
  capacityMl: number,
  isDefault = false,
): WaterContainer {
  return { capacityMl, id, isDefault, name }
}

const bottle = container("bottle", "Bottle", 1100, true)
const glass = container("glass", "Glass", 250)
const mug = container("mug", "Mug", 250)

describe("sortByCapacity", () => {
  it("sorts smallest first, ties by name, without changing the input", () => {
    const containers = [bottle, mug, glass]

    expect(sortByCapacity(containers).map((c) => c.id)).toEqual([
      "glass",
      "mug",
      "bottle",
    ])
    expect(containers.map((c) => c.id)).toEqual(["bottle", "mug", "glass"])
  })
})

describe("containerChoices", () => {
  it("labels each container with its name and capacity, valued by id", () => {
    expect(containerChoices("en", [bottle, glass])).toEqual([
      { label: "Glass · 250 ml", value: "glass" },
      { label: "Bottle · 1,100 ml", value: "bottle" },
    ])
  })

  it("writes the capacity in the language's notation", () => {
    expect(containerChoices("pt-BR", [bottle])[0].label).toBe(
      "Bottle · 1.100 ml",
    )
  })
})
