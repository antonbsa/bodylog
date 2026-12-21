import { afterEach, describe, expect, it, vi } from "vitest"

import { newUuid } from "@/lib/uuid"

describe("newUuid", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("makes a v4 UUID the server's id check accepts", () => {
    expect(newUuid()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    )
  })

  it("makes a different id each time", () => {
    expect(newUuid()).not.toBe(newUuid())
  })

  it("works where crypto.randomUUID is missing, as over plain-HTTP LAN", () => {
    vi.stubGlobal("crypto", {
      getRandomValues: crypto.getRandomValues.bind(crypto),
    })

    expect(newUuid()).toMatch(/^[0-9a-f-]{36}$/)
  })
})
