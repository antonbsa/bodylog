import { Hono } from "hono"

import {
  UpdateProfileRequest,
  type SessionResponse,
} from "../../../../../contracts/auth"
import type { OkResponse } from "../../../../../contracts/http"
import { UnauthorizedError } from "../../../../../infra/errors"
import { parseBody } from "../../http/request-validation"
import type { AppEnv } from "../../types"
import { clearSessionCookie } from "../auth/session"
import { updateProfile } from "./update-profile"

export const meRoutes = new Hono<AppEnv>()

meRoutes.patch("/", async (c) => {
  const update = await parseBody(
    c,
    UpdateProfileRequest,
    "INVALID_PROFILE_INPUT",
  )

  const user = await updateProfile(c.get("repositories"), c.get("user"), update)

  if (!user) {
    throw new UnauthorizedError()
  }

  return c.json({ user } satisfies SessionResponse)
})

meRoutes.delete("/", async (c) => {
  await c.get("repositories").users.delete(c.get("userId"))
  clearSessionCookie(c)

  return c.json({ ok: true } satisfies OkResponse)
})
