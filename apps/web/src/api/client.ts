import { throwApiError, type ErrorFallback } from "../../../../infra/errors"

export function api(url: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers)

  headers.set("cache-control", "no-store")

  return fetch(url, {
    ...init,
    cache: init?.cache ?? "no-store",
    headers,
  })
}

/** Calls the API and returns the parsed JSON body (`undefined` for 204); a non-OK response throws the server's structured error, or `fallback` when it has none. */
export async function request<T>(
  path: string,
  init: RequestInit | undefined,
  fallback: ErrorFallback,
): Promise<T> {
  const response = await api(path, init)

  if (!response.ok) await throwApiError(response, fallback)

  if (response.status === 204) return undefined as T

  return (await response.json()) as T
}
