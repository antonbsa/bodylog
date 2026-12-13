import type { ApiError } from "@errors"
import type {
  Language,
  SessionResponse,
  SessionUser,
  UpdateProfileRequest,
} from "@contracts/auth"
import {
  api,
  createFallbackApiError,
  parseApiError,
  request,
} from "@/api/client"

type LoginResult =
  | {
      ok: true
    }
  | {
      error: ApiError
      ok: false
    }

/** The signed-in user, or null when there is no live session or the request fails. */
export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const response = await api("/api/auth/session", { method: "GET" })

    return response.ok
      ? ((await response.json()) as SessionResponse).user
      : null
  } catch {
    return null
  }
}

export async function updateProfile(
  update: UpdateProfileRequest,
  signal?: AbortSignal,
): Promise<SessionUser> {
  const payload = await request<SessionResponse>(
    "/api/me",
    {
      body: JSON.stringify(update),
      headers: { "content-type": "application/json" },
      method: "PATCH",
      signal,
    },
    "SAVE_PROFILE_FAILED",
  )

  return payload.user
}

/** Signs in as the local seed user, creating it in `language` on first use; the API answers 404 outside `npm run dev`. */
export async function devLogin(language: Language): Promise<LoginResult> {
  try {
    const response = await api(
      `/api/auth/dev-login?${new URLSearchParams({ language })}`,
      { method: "POST" },
    )

    if (response.ok) {
      return { ok: true }
    }

    return {
      error: await parseApiError(response, "DEV_LOGIN_FAILED"),
      ok: false,
    }
  } catch {
    return {
      error: createFallbackApiError("LOGIN_FAILED"),
      ok: false,
    }
  }
}

export async function logout(): Promise<void> {
  await request<unknown>(
    "/api/auth/logout",
    { method: "POST" },
    "LOGOUT_FAILED",
  )
}
