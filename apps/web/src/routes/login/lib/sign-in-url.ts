import type { Language } from "@contracts/auth"

/** Where a provider's sign-in starts; the API creates a new account in `language`. */
export function getSignInUrl(
  provider: "github" | "google",
  language: Language,
): string {
  return `/api/auth/${provider}?${new URLSearchParams({ language })}`
}
