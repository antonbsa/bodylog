import { describe, expect, it } from "vitest"

import {
  getSignInErrorKey,
  withoutSignInError,
} from "../../apps/web/src/routes/login/lib/sign-in-error"

describe("getSignInErrorKey", () => {
  it("maps each callback error code to its catalog key", () => {
    expect(getSignInErrorKey("?error=declined")).toBe("login.error.declined")
    expect(getSignInErrorKey("?error=state")).toBe("login.error.state")
    expect(getSignInErrorKey("?error=failed")).toBe("login.error.failed")
  })

  it("shows nothing without a code or for an unknown one", () => {
    expect(getSignInErrorKey("")).toBeNull()
    expect(getSignInErrorKey("?error=toString")).toBeNull()
    expect(getSignInErrorKey("?other=1")).toBeNull()
  })
})

describe("withoutSignInError", () => {
  it("drops only the error parameter", () => {
    expect(withoutSignInError("https://app.example/?error=state")).toBe("/")
    expect(
      withoutSignInError("https://app.example/history?a=1&error=failed#x"),
    ).toBe("/history?a=1#x")
  })
})
