import { Hono } from "hono"

import { MAX_API_TOKENS_PER_USER } from "../../../../../domain/api-token"
import type {
  ApiTokenListResponse,
  CreateApiTokenResponse,
} from "../../../../../contracts/api-tokens"
import type { OkResponse } from "../../../../../contracts/http"
import { ApiTokenRepository } from "../../db/repositories/api-tokens"
import { createOpaqueSecret, hashSecret } from "../../http/credentials"
import {
  createApiTokenLimitError,
  createNotFoundError,
  createValidationError,
  parseApiTokenName,
} from "../../http/request-validation"
import type { AppEnv } from "../../types"

const API_TOKEN_PREFIX = "bl_"

// Mounted behind requireSession: a personal token never manages tokens.
export const apiTokenRoutes = new Hono<AppEnv>()

apiTokenRoutes.get("/", async (c) => {
  const repository = new ApiTokenRepository(c.env.DB, c.get("userId"))
  return c.json({
    items: await repository.list(),
  } satisfies ApiTokenListResponse)
})

apiTokenRoutes.post("/", async (c) => {
  const body: unknown = await c.req.json().catch(() => null)
  const name = parseApiTokenName(body)

  if (name === null) {
    throw createValidationError("INVALID_API_TOKEN_NAME")
  }

  const token = `${API_TOKEN_PREFIX}${createOpaqueSecret()}`
  const repository = new ApiTokenRepository(c.env.DB, c.get("userId"))
  const result = await repository.create(
    { lastFour: token.slice(-4), name, tokenHash: await hashSecret(token) },
    MAX_API_TOKENS_PER_USER,
  )

  if (!result.created) {
    throw result.reason === "limit-reached"
      ? createApiTokenLimitError(MAX_API_TOKENS_PER_USER)
      : createValidationError("DUPLICATE_API_TOKEN_NAME")
  }

  return c.json(
    { item: result.token, token } satisfies CreateApiTokenResponse,
    201,
  )
})

apiTokenRoutes.delete("/:id", async (c) => {
  const repository = new ApiTokenRepository(c.env.DB, c.get("userId"))

  if (!(await repository.delete(c.req.param("id")))) {
    throw createNotFoundError("API_TOKEN_NOT_FOUND")
  }

  return c.json({ ok: true } satisfies OkResponse)
})
