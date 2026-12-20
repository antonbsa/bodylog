import { describe, expect, it, vi } from "vitest"

import {
  encryptPayload,
  sendWebPush,
  VAPID_SUBJECT,
} from "../../apps/api/src/features/push/web-push"

const base64Url = (bytes: Uint8Array) =>
  Buffer.from(bytes).toString("base64url")
const fromBase64Url = (value: string) =>
  new Uint8Array(Buffer.from(value, "base64url"))

// RFC 8291 Appendix A.
const rfc = {
  authSecret: "BTBZMqHH6r4Tts7J_aSIgg",
  plaintext: "When I grow up, I want to be a watermelon",
  salt: "DGv6ra1nlYgDCS1FRnbzlw",
  serverPrivate: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
  serverPublic:
    "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  userPublic:
    "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  body: "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
}

async function importServerKeys(): Promise<CryptoKeyPair> {
  const point = fromBase64Url(rfc.serverPublic)
  const x = base64Url(point.slice(1, 33))
  const y = base64Url(point.slice(33, 65))
  const algorithm = { name: "ECDH", namedCurve: "P-256" }

  return {
    privateKey: await crypto.subtle.importKey(
      "jwk",
      { crv: "P-256", d: rfc.serverPrivate, kty: "EC", x, y },
      algorithm,
      true,
      ["deriveBits"],
    ),
    publicKey: await crypto.subtle.importKey("raw", point, algorithm, true, []),
  }
}

describe("encryptPayload", () => {
  it("matches the RFC 8291 appendix A message", async () => {
    const body = await encryptPayload(
      { auth: rfc.authSecret, p256dh: rfc.userPublic },
      rfc.plaintext,
      { salt: fromBase64Url(rfc.salt), serverKeys: await importServerKeys() },
    )

    expect(base64Url(body)).toBe(rfc.body)
  })
})

async function vapidKeys() {
  const pair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  )
  const publicKey = base64Url(
    new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)),
  )
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey)

  return { pair, privateKey: jwk.d as string, publicKey }
}

async function deviceSubscription(endpoint: string) {
  const pair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"],
  )

  return {
    auth: base64Url(crypto.getRandomValues(new Uint8Array(16))),
    endpoint,
    p256dh: base64Url(
      new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)),
    ),
  }
}

const NOW = new Date("2026-06-10T12:00:00.000Z")

async function send(
  endpoint: string,
  response: Response | Error,
  options: { topic?: string } = {},
) {
  const keys = await vapidKeys()
  const fetchMock = vi.fn<typeof fetch>(async () => {
    if (response instanceof Error) {
      throw response
    }

    return response
  })
  const result = await sendWebPush(
    keys,
    await deviceSubscription(endpoint),
    "hello",
    { ...options, fetch: fetchMock as unknown as typeof fetch, now: () => NOW },
  )
  const [url, init] = fetchMock.mock.calls[0] ?? []

  return {
    headers: (init as RequestInit | undefined)?.headers as
      | Record<string, string>
      | undefined,
    keys,
    result,
    url,
  }
}

describe("sendWebPush", () => {
  it("posts the encrypted message with a VAPID header the public key verifies", async () => {
    const { headers, keys, result, url } = await send(
      "https://fcm.googleapis.com/fcm/send/abc",
      new Response(null, { status: 201 }),
    )

    expect(result).toEqual({ status: "ok" })
    expect(url).toBe("https://fcm.googleapis.com/fcm/send/abc")
    expect(headers).toMatchObject({
      "Content-Encoding": "aes128gcm",
      TTL: "3600",
      Urgency: "high",
    })

    const match = /^vapid t=([^,]+), k=(.+)$/.exec(headers?.Authorization ?? "")
    const [header, claims, signature] = (match?.[1] ?? "").split(".")

    expect(match?.[2]).toBe(keys.publicKey)
    expect(
      JSON.parse(Buffer.from(header ?? "", "base64url").toString()),
    ).toEqual({ alg: "ES256", typ: "JWT" })
    expect(
      JSON.parse(Buffer.from(claims ?? "", "base64url").toString()),
    ).toEqual({
      aud: "https://fcm.googleapis.com",
      exp: NOW.getTime() / 1000 + 12 * 60 * 60,
      sub: VAPID_SUBJECT,
    })
    expect(fromBase64Url(signature ?? "")).toHaveLength(64)
    expect(
      await crypto.subtle.verify(
        { hash: "SHA-256", name: "ECDSA" },
        keys.pair.publicKey,
        fromBase64Url(signature ?? ""),
        new TextEncoder().encode(`${header}.${claims}`),
      ),
    ).toBe(true)
  })

  it("adds the Topic header, except for Apple's push service", async () => {
    const other = await send(
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      new Response(null, { status: 201 }),
      { topic: "daily-reminder" },
    )
    const apple = await send(
      "https://web.push.apple.com/abc",
      new Response(null, { status: 201 }),
      { topic: "daily-reminder" },
    )

    expect(other.headers?.Topic).toBe("daily-reminder")
    expect(apple.headers).not.toHaveProperty("Topic")
  })

  it.each([404, 410])("reports %i as gone", async (status) => {
    const { result } = await send(
      "https://fcm.googleapis.com/a",
      new Response("expired", { status }),
    )

    expect(result).toEqual({ status: "gone" })
  })

  it("reports any other rejection as failed with its status", async () => {
    const { result } = await send(
      "https://fcm.googleapis.com/a",
      new Response("bad vapid", { status: 403 }),
    )

    expect(result).toMatchObject({
      error: expect.stringContaining("bad vapid"),
      httpStatus: 403,
      status: "failed",
    })
  })

  it("reports a network error as failed with no status", async () => {
    const { result } = await send(
      "https://fcm.googleapis.com/a",
      new Error("offline"),
    )

    expect(result).toMatchObject({
      error: expect.stringContaining("offline"),
      httpStatus: null,
      status: "failed",
    })
  })

  it("fails a push service that never answers once the timeout passes", async () => {
    // Fake timers don't drive AbortSignal.timeout, so it returns an already-aborted signal.
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockImplementation(() => AbortSignal.abort(new Error("timed out")))

    try {
      const keys = await vapidKeys()
      const fetchMock = vi.fn<typeof fetch>(
        (_, init) =>
          new Promise((_resolve, reject) => {
            // Only an abort ends this request, like a push service that never answers.
            init?.signal?.throwIfAborted()
            init?.signal?.addEventListener("abort", () =>
              reject(init.signal?.reason),
            )
          }),
      )
      const result = await sendWebPush(
        keys,
        await deviceSubscription("https://fcm.googleapis.com/a"),
        "hello",
        { fetch: fetchMock as unknown as typeof fetch, now: () => NOW },
      )

      expect(timeout).toHaveBeenCalledWith(5000)
      expect(result).toMatchObject({ httpStatus: null, status: "failed" })
    } finally {
      timeout.mockRestore()
    }
  })

  it("reports undecodable subscription keys as gone without calling the push service", async () => {
    const keys = await vapidKeys()
    const fetchMock = vi.fn()
    const result = await sendWebPush(
      keys,
      {
        auth: "x",
        endpoint: "https://fcm.googleapis.com/a",
        p256dh: "not-a-key",
      },
      "hello",
      { fetch: fetchMock as unknown as typeof fetch, now: () => NOW },
    )

    expect(result).toEqual({ status: "gone" })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("reports an invalid VAPID key as failed, since the subscription isn't at fault", async () => {
    const fetchMock = vi.fn()
    const result = await sendWebPush(
      { privateKey: "nope", publicKey: "nope" },
      await deviceSubscription("https://fcm.googleapis.com/a"),
      "hello",
      { fetch: fetchMock as unknown as typeof fetch, now: () => NOW },
    )

    expect(result).toMatchObject({ httpStatus: null, status: "failed" })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
