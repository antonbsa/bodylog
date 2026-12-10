import { Hono } from "hono"

import type { OkResponse } from "../../../../../contracts/http"
import {
  DeletePushSubscriptionRequest,
  PushSubscriptionRequest,
  type VapidPublicKeyResponse,
} from "../../../../../contracts/push"
import { getVapidKeys } from "../../config"
import { PushSubscriptionRepository } from "../../db/repositories/push-subscriptions"
import { parseBody } from "../../http/request-validation"
import type { AppEnv } from "../../types"

export const pushRoutes = new Hono<AppEnv>()

pushRoutes.get("/vapid-public-key", (c) => {
  return c.json({
    publicKey: getVapidKeys(c.env).publicKey,
  } satisfies VapidPublicKeyResponse)
})

export const pushSubscriptionRoutes = new Hono<AppEnv>()

pushSubscriptionRoutes.post("/", async (c) => {
  const subscription = await parseBody(
    c,
    PushSubscriptionRequest,
    "INVALID_PUSH_SUBSCRIPTION",
  )

  await new PushSubscriptionRepository(c.env.DB).upsert(
    c.get("userId"),
    subscription,
  )

  return c.json({ ok: true } satisfies OkResponse)
})

// Deleting an endpoint the caller doesn't hold is a no-op, so sign-out never fails on a stale row.
pushSubscriptionRoutes.delete("/", async (c) => {
  const { endpoint } = await parseBody(
    c,
    DeletePushSubscriptionRequest,
    "INVALID_PUSH_SUBSCRIPTION",
  )

  await new PushSubscriptionRepository(c.env.DB).deleteForUser(
    c.get("userId"),
    endpoint,
  )

  return c.json({ ok: true } satisfies OkResponse)
})
