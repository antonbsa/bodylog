import type {
  PushDevice,
  PushSubscriptionRequest,
} from "../../../../../contracts/push"

/** Web Push keeps an undelivered reminder this long; a morning reminder hours late would only confuse. */
const PUSH_TTL_SECONDS = 60 * 60

/** RFC 8292 caps the VAPID JWT at 24h; 12h leaves room for clock skew. */
const VAPID_JWT_LIFETIME_SECONDS = 12 * 60 * 60

/** The VAPID `sub` claim: a contact for the push service operators. */
export const VAPID_SUBJECT = "https://weekilo.antonbsa.dev"

/** Apple's push service rejects any `Topic` header with 400 BadWebPushTopic. */
const APPLE_PUSH_HOST = "web.push.apple.com"

/** A push service that holds the request open must not stall the reminder run for the devices after it. */
const PUSH_TIMEOUT_MS = 5000

export type VapidKeys = {
  /** Base64url uncompressed P-256 point. */
  publicKey: string
  /** Base64url private scalar `d`. */
  privateKey: string
}

/** `gone` (404/410, or keys that can't be used) means delete the subscription; `failed` is only worth logging. */
export type WebPushResult =
  | { status: "ok" }
  | { status: "gone" }
  | { status: "failed"; httpStatus: number | null; error: string }

type Deps = {
  fetch?: typeof fetch
  now?: () => Date
  /** Replaces the random salt and ephemeral key pair, for known-answer tests. */
  salt?: Uint8Array
  serverKeys?: CryptoKeyPair
  /** RFC 8030 `Topic`: lets the push service replace a still-undelivered message. */
  topic?: string
}

// WebCrypto's BufferSource inputs require views over a plain ArrayBuffer.
type Bytes = Uint8Array<ArrayBuffer>

const encoder = new TextEncoder()

function utf8(value: string): Bytes {
  return encoder.encode(value) as Bytes
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ""

  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }

  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function fromBase64Url(value: string): Bytes {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/")
  const binary = atob(padded.padEnd(Math.ceil(padded.length / 4) * 4, "="))

  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

function concat(...parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let offset = 0

  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }

  return out
}

async function hkdf(
  salt: Bytes,
  ikm: Bytes,
  info: Bytes,
  length: number,
): Promise<Bytes> {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, [
    "deriveBits",
  ])

  return new Uint8Array(
    await crypto.subtle.deriveBits(
      { hash: "SHA-256", info, name: "HKDF", salt },
      key,
      length * 8,
    ),
  )
}

/**
 * RFC 8291 `aes128gcm` message: ECDH with the device's `p256dh`, HKDF chained through its `auth` secret,
 * and one AES-128-GCM record holding the whole payload.
 */
export async function encryptPayload(
  keys: PushSubscriptionRequest["keys"],
  plaintext: string,
  overrides: Pick<Deps, "salt" | "serverKeys"> = {},
): Promise<Bytes> {
  const devicePublic = fromBase64Url(keys.p256dh)
  const authSecret = fromBase64Url(keys.auth)
  const devicePublicKey = await crypto.subtle.importKey(
    "raw",
    devicePublic,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  )
  const serverKeys =
    overrides.serverKeys ??
    (await crypto.subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveBits"],
    ))
  const serverPublic = new Uint8Array(
    await crypto.subtle.exportKey("raw", serverKeys.publicKey),
  )
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "ECDH", public: devicePublicKey },
      serverKeys.privateKey,
      256,
    ),
  )
  const ikm = await hkdf(
    authSecret,
    sharedSecret,
    concat(utf8("WebPush: info\0"), devicePublic, serverPublic),
    32,
  )
  const salt = (overrides.salt ??
    crypto.getRandomValues(new Uint8Array(16))) as Bytes
  const contentKey = await crypto.subtle.importKey(
    "raw",
    await hkdf(salt, ikm, utf8("Content-Encoding: aes128gcm\0"), 16),
    "AES-GCM",
    false,
    ["encrypt"],
  )
  const nonce = await hkdf(salt, ikm, utf8("Content-Encoding: nonce\0"), 12)
  // 0x02 is the padding delimiter of the only, final record.
  const record = concat(utf8(plaintext), new Uint8Array([2]))
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { iv: nonce, name: "AES-GCM" },
      contentKey,
      record,
    ),
  )
  const recordSize = new Uint8Array(4)

  new DataView(recordSize.buffer).setUint32(0, 4096)

  // Header: salt (16) | record size (4) | key id length (1) | key id (the server public key).
  return concat(
    salt,
    recordSize,
    new Uint8Array([serverPublic.length]),
    serverPublic,
    ciphertext,
  )
}

/** RFC 8292 `Authorization` value: an ES256 JWT for the endpoint's origin plus the public key. */
async function vapidAuthorization(
  keys: VapidKeys,
  endpoint: string,
  now: Date,
): Promise<string> {
  const point = fromBase64Url(keys.publicKey)
  // WebCrypto imports an EC private key only as JWK, so rebuild it from the two raw values.
  const signingKey = await crypto.subtle.importKey(
    "jwk",
    {
      crv: "P-256",
      d: keys.privateKey,
      kty: "EC",
      x: toBase64Url(point.slice(1, 33)),
      y: toBase64Url(point.slice(33, 65)),
    },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  )
  const header = toBase64Url(utf8(JSON.stringify({ alg: "ES256", typ: "JWT" })))
  const claims = toBase64Url(
    utf8(
      JSON.stringify({
        aud: new URL(endpoint).origin,
        exp: Math.floor(now.getTime() / 1000) + VAPID_JWT_LIFETIME_SECONDS,
        sub: VAPID_SUBJECT,
      }),
    ),
  )
  // WebCrypto's ECDSA output is already the raw r||s a JWS expects.
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      { hash: "SHA-256", name: "ECDSA" },
      signingKey,
      utf8(`${header}.${claims}`),
    ),
  )

  return `vapid t=${header}.${claims}.${toBase64Url(signature)}, k=${keys.publicKey}`
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Sends one Web Push message; delivery problems come back in the result instead of throwing. */
export async function sendWebPush(
  vapid: VapidKeys,
  device: PushDevice,
  payload: string,
  deps: Deps = {},
): Promise<WebPushResult> {
  let authorization: string

  try {
    authorization = await vapidAuthorization(
      vapid,
      device.endpoint,
      (deps.now ?? (() => new Date()))(),
    )
  } catch (error) {
    // A server key problem isn't the subscription's fault, so it must not delete it.
    return {
      error: `VAPID signing failed: ${describe(error)}`,
      httpStatus: null,
      status: "failed",
    }
  }

  let body: Bytes

  try {
    body = await encryptPayload(device, payload, deps)
  } catch {
    // Keys that can't be decoded never work, so the subscription is dead like a 410.
    return { status: "gone" }
  }

  const isApple = new URL(device.endpoint).hostname === APPLE_PUSH_HOST
  let response: Response

  try {
    response = await (deps.fetch ?? fetch)(device.endpoint, {
      body,
      headers: {
        Authorization: authorization,
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        TTL: String(PUSH_TTL_SECONDS),
        Urgency: "high",
        ...(deps.topic && !isApple ? { Topic: deps.topic } : {}),
      },
      method: "POST",
      signal: AbortSignal.timeout(PUSH_TIMEOUT_MS),
    })
  } catch (error) {
    return {
      error: `Push request failed: ${describe(error)}`,
      httpStatus: null,
      status: "failed",
    }
  }

  if (response.ok) {
    return { status: "ok" }
  }

  if (response.status === 404 || response.status === 410) {
    return { status: "gone" }
  }

  const text = (await response.text().catch(() => "")).slice(0, 500)

  return {
    error: `Push service responded ${response.status}: ${text}`,
    httpStatus: response.status,
    status: "failed",
  }
}
