import {
  createFallbackApiError as createInfraFallbackApiError,
  parseApiError as parseInfraApiError,
  throwApiError as throwInfraApiError,
  type ApiError,
} from "@errors"
import type { ErrorCode } from "@contracts/http"
import type { FallbackErrorCode } from "@/lib/error-text"

// Typed over the shared helpers so every web call site names a code the error table has.
export function parseApiError(
  response: Response,
  fallbackCode: FallbackErrorCode,
): Promise<ApiError> {
  return parseInfraApiError(response, fallbackCode)
}

export function createFallbackApiError(
  code: ErrorCode | FallbackErrorCode,
): ApiError {
  return createInfraFallbackApiError(code)
}

export function throwApiError(
  response: Response,
  fallbackCode: FallbackErrorCode,
): Promise<never> {
  return throwInfraApiError(response, fallbackCode)
}

export function api(url: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers)

  headers.set("cache-control", "no-store")

  return fetch(url, {
    ...init,
    cache: init?.cache ?? "no-store",
    headers,
  })
}

/** `json` is sent as the JSON body, with its content type. */
type JsonRequestInit = Omit<RequestInit, "body"> & { json?: unknown }

function withJsonBody({ json, ...init }: JsonRequestInit): RequestInit {
  if (json === undefined) return init

  const headers = new Headers(init.headers)

  headers.set("content-type", "application/json")

  return { ...init, body: JSON.stringify(json), headers }
}

/** Calls the API and returns the parsed JSON body (`undefined` for 204); a non-OK response throws the server's structured error, or one carrying `fallbackCode` when it has none. */
export async function request<T>(
  path: string,
  init: JsonRequestInit | undefined,
  fallbackCode: FallbackErrorCode,
): Promise<T> {
  const response = await api(path, init && withJsonBody(init))

  if (!response.ok) await throwApiError(response, fallbackCode)

  if (response.status === 204) return undefined as T

  return (await response.json()) as T
}

/** A request that got no answer at all (offline, dropped connection): `fetch` rejects with a TypeError, where any HTTP answer resolves. */
export function isNetworkError(error: unknown): boolean {
  return error instanceof TypeError
}
