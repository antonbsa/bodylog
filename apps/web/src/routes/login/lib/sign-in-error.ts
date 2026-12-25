import type { MessageKey } from "@domain/messages"

const SIGN_IN_ERROR_KEYS = new Map<string, MessageKey>([
  ["declined", "login.error.declined"],
  ["failed", "login.error.failed"],
  ["state", "login.error.state"],
])

/** The catalog key of the message for the `?error=` code the sign-in callback redirects with; null for no code or an unknown one. */
export function getSignInErrorKey(search: string): MessageKey | null {
  const code = new URLSearchParams(search).get("error")

  return code ? (SIGN_IN_ERROR_KEYS.get(code) ?? null) : null
}

/** The same address without the `error` parameter, so a reload doesn't show the message again. */
export function withoutSignInError(url: string): string {
  const parsed = new URL(url)

  parsed.searchParams.delete("error")

  return `${parsed.pathname}${parsed.search}${parsed.hash}`
}
