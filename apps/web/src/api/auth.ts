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
  throwApiError,
} from "@/api/client"

type LoginResult =
  | {
      ok: true
    }
  | {
      error: ApiError
      ok: false
    }

let confirmedUserId: string | null = null

/** Whether the server named `userId` as the signed-in user since the app opened; a user restored from the device may predate a sign-in as someone else. */
export const isConfirmedSessionUser = (userId: string) =>
  userId === confirmedUserId

/**
 * The signed-in user, or null when the server says there is no live session (401).
 * A network error or any other failed answer throws: the server did not end the session, so the app keeps the user it has.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const response = await api("/api/auth/session", { method: "GET" })

  if (response.status === 401) {
    confirmedUserId = null

    return null
  }

  if (!response.ok) {
    await throwApiError(response, "LOGIN_FAILED")
  }

  const { user } = (await response.json()) as SessionResponse

  confirmedUserId = user.id

  return user
}

export async function updateProfile(
  update: UpdateProfileRequest,
  signal?: AbortSignal,
): Promise<SessionUser> {
  const payload = await request<SessionResponse>(
    "/api/me",
    {
      json: update,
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

/** Deletes the signed-in account and everything it holds on the server, ending its sessions on every device. */
export async function deleteAccount(): Promise<void> {
  await request<unknown>(
    "/api/me",
    { method: "DELETE" },
    "DELETE_ACCOUNT_FAILED",
  )
}

export async function logout(): Promise<void> {
  await request<unknown>(
    "/api/auth/logout",
    { method: "POST" },
    "LOGOUT_FAILED",
  )
}
