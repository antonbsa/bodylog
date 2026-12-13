import { describe, expect, it } from "vitest"

import { getSignInUrl } from "../../apps/web/src/routes/login/lib/sign-in-url"

describe("getSignInUrl", () => {
  it("carries the device language to the provider's sign-in start", () => {
    expect(getSignInUrl("github", "en")).toBe("/api/auth/github?language=en")
    expect(getSignInUrl("google", "pt-BR")).toBe(
      "/api/auth/google?language=pt-BR",
    )
  })
})
