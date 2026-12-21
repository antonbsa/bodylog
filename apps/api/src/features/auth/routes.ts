import { Hono } from "hono"
import { csrf } from "hono/csrf"

import type { OkResponse } from "../../../../../contracts/http"
import type { SessionResponse } from "../../../../../contracts/auth"
import { NotFoundError } from "../../../../../infra/errors"
import { isDevLoginEnabled } from "../../config"
import { UserRepository } from "../../db/repositories/users"
import { requireSession } from "../../http/require-session"
import type { AppEnv } from "../../types"
import { githubAuthRoutes } from "./github"
import { googleAuthRoutes } from "./google"
import { endSession, startSession } from "./session"
import { parseSignInLanguage } from "./sign-in-language"

export const authRoutes = new Hono<AppEnv>()

authRoutes.route("/github", githubAuthRoutes)
authRoutes.route("/google", googleAuthRoutes)

authRoutes.get("/session", requireSession, async (c) => {
  return c.json({ user: c.get("user") } satisfies SessionResponse)
})

authRoutes.post("/logout", csrf(), async (c) => {
  await endSession(c)

  return c.json({ ok: true } satisfies OkResponse)
})

authRoutes.post("/dev-login", async (c) => {
  if (!isDevLoginEnabled(c.env)) {
    // Same answer as an unknown route, so deployed environments don't reveal it exists.
    throw new NotFoundError({
      action: "Check the address and try again.",
      code: "ROUTE_NOT_FOUND",
      message: "Route not found.",
    })
  }

  const user = await new UserRepository(c.env.DB).upsertFromProfile(
    {
      displayName: "Dev",
      email: null,
      provider: "dev",
      providerUserId: "dev",
    },
    parseSignInLanguage(c.req.query("language")),
  )

  await startSession(c, user.id)

  return c.json({ user } satisfies SessionResponse)
})
