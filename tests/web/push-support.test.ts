import { describe, expect, it } from "vitest"

import {
  isPushSupported,
  urlBase64ToUint8Array,
} from "../../apps/web/src/routes/settings/lib/push-support"

describe("isPushSupported", () => {
  const full = {
    Notification: class {},
    PushManager: class {},
    navigator: { serviceWorker: {} },
  }

  it("needs a service worker, PushManager and Notification", () => {
    expect(isPushSupported(full)).toBe(true)
    expect(isPushSupported({ ...full, PushManager: undefined })).toBe(false)
    expect(isPushSupported({ ...full, Notification: undefined })).toBe(false)
    expect(isPushSupported({ ...full, navigator: {} })).toBe(false)
    expect(isPushSupported({})).toBe(false)
  })
})

describe("urlBase64ToUint8Array", () => {
  it("decodes base64url without padding", () => {
    expect([...urlBase64ToUint8Array("AQID")]).toEqual([1, 2, 3])
    expect([...urlBase64ToUint8Array("AQI")]).toEqual([1, 2])
  })

  it("maps the url-safe alphabet back to base64", () => {
    // 0xfb 0xff 0xbf is "-_-_" in base64url and "+/+/" in base64.
    expect([...urlBase64ToUint8Array("-_-_")]).toEqual([0xfb, 0xff, 0xbf])
  })
})
