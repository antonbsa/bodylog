import { createMiddleware } from "hono/factory"

import { UnauthorizedError } from "../../../../infra/errors"
import { resolveSession } from "../features/auth/session"
import type { AppEnv } from "../types"
import { createRequestRepositories } from "./request-repositories"

export const requireSession = createMiddleware<AppEnv>(async (c, next) => {
  const user = await resolveSession(c)

  if (!user) {
    throw new UnauthorizedError()
  }

  c.set("user", user)
  c.set("userId", user.id)
  c.set("repositories", createRequestRepositories(c.env.DB, user.id))
  await next()
})
