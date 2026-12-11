import { Hono } from "hono"

import {
  UpdateProfileRequest,
  type SessionResponse,
} from "../../../../../contracts/auth"
import { UnauthorizedError } from "../../../../../infra/errors"
import { UserRepository } from "../../db/repositories/users"
import { parseBody } from "../../http/request-validation"
import type { AppEnv } from "../../types"

export const meRoutes = new Hono<AppEnv>()

meRoutes.patch("/", async (c) => {
  const update = await parseBody(
    c,
    UpdateProfileRequest,
    "INVALID_PROFILE_INPUT",
  )

  const user = await new UserRepository(c.env.DB).updateProfile(
    c.get("userId"),
    update,
  )

  if (!user) {
    throw new UnauthorizedError()
  }

  return c.json({ user } satisfies SessionResponse)
})
