import { createMiddleware } from "hono/factory"

import { UnauthorizedError } from "../../../../infra/errors"
import { recordApiTokenUse } from "../db/repositories/api-tokens"
import type { AppEnv } from "../types"
import { hashSecret } from "./credentials"
import { createRequestRepositories } from "./request-repositories"

const BEARER_PATTERN = /^bearer +(.+)$/i

function invalidToken() {
  return new UnauthorizedError({
    action: "Envie o cabeçalho Authorization: Bearer <token>.",
    code: "API_TOKEN_INVALID",
    message: "Token de API inválido ou ausente.",
  })
}

/** Authorizes a route by a personal API token in `Authorization: Bearer`; the session cookie never does (ADR 0047). */
export const requireApiToken = createMiddleware<AppEnv>(async (c, next) => {
  const token = BEARER_PATTERN.exec(c.req.header("authorization") ?? "")?.[1]
  const userId = token
    ? await recordApiTokenUse(c.env.DB, await hashSecret(token), new Date())
    : null

  if (!userId) {
    throw invalidToken()
  }

  const repositories = createRequestRepositories(c.env.DB, userId)
  const user = await repositories.users.getById(userId)

  if (!user) {
    throw invalidToken()
  }

  c.set("user", user)
  c.set("userId", user.id)
  c.set("repositories", repositories)
  await next()
})
