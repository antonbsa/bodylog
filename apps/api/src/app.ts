import { type ErrorHandler, Hono, type NotFoundHandler } from "hono"
import { csrf } from "hono/csrf"
import { HTTPException } from "hono/http-exception"

import {
  AppError,
  InternalServerError,
  NotFoundError,
} from "../../../infra/errors"
import { apiTokenRoutes } from "./features/api-tokens/routes"
import { authRoutes } from "./features/auth/routes"
import { collectorRoutes } from "./features/collector/routes"
import { csvExportRoutes, csvImportRoutes } from "./features/csv/routes"
import { dashboardRoutes } from "./features/dashboard/routes"
import { goalHistoryRoutes, goalRoutes } from "./features/goals/routes"
import { historyRoutes } from "./features/history/routes"
import { importFormatRoutes } from "./features/import-format/routes"
import { mcpRoutes } from "./features/mcp/routes"
import { meRoutes } from "./features/me/routes"
import { measurementRoutes } from "./features/measurements/routes"
import { trendsRoutes } from "./features/trends/routes"
import { pushRoutes, pushSubscriptionRoutes } from "./features/push/routes"
import { waterRoutes } from "./features/water/routes"
import { describeError } from "./db/describe-error"
import { requireSession } from "./http/require-session"
import type { OkResponse, SerializedAppError } from "../../../contracts/http"
import type { AppEnv } from "./types"

export const app = new Hono<AppEnv>()

export const handleAppError: ErrorHandler<AppEnv> = (error, c) => {
  if (error instanceof AppError) {
    return c.json(error.toJSON(), error.statusCode)
  }

  // csrf() rejects with an HTTPException that already carries the 403 response.
  if (error instanceof HTTPException) {
    return error.getResponse()
  }

  console.error({
    error: describeError(error),
    method: c.req.method,
    path: c.req.path,
  })

  const appError = new InternalServerError({ cause: error })

  return c.json(
    appError.toJSON() satisfies SerializedAppError,
    appError.statusCode,
  )
}

// In production only /api/* and the paths in run_worker_first reach the Worker; other paths are static assets or the SPA.
export const handleNotFound: NotFoundHandler<AppEnv> = (c) => {
  const error = new NotFoundError({
    action: "Check the address and try again.",
    code: "ROUTE_NOT_FOUND",
    message: "Route not found.",
  })

  return c.json(error.toJSON() satisfies SerializedAppError, error.statusCode)
}

app.onError(handleAppError)
app.notFound(handleNotFound)

app.get("/api/health", (c) => {
  return c.json({ ok: true } satisfies OkResponse)
})

app.route("/", importFormatRoutes)

app.route("/", mcpRoutes)

app.route("/api/auth", authRoutes)

app.route("/api/collector", collectorRoutes)

// csrf() answers 403 to a write whose Sec-Fetch-Site/Origin is not this origin; it only inspects form-encoded and text/plain bodies, the ones a cross-site page can send without a preflight.
// Guarding each prefix rather than /api/* keeps unknown /api paths a 404 instead of a 401.
const protectedApi = new Hono<AppEnv>()

for (const [prefix, routes] of [
  ["/measurements", measurementRoutes],
  ["/dashboard", dashboardRoutes],
  ["/goal", goalRoutes],
  ["/goals", goalHistoryRoutes],
  ["/history", historyRoutes],
  ["/trends", trendsRoutes],
  ["/export", csvExportRoutes],
  ["/import", csvImportRoutes],
  ["/me", meRoutes],
  ["/push", pushRoutes],
  ["/push-subscriptions", pushSubscriptionRoutes],
  ["/tokens", apiTokenRoutes],
  ["/water", waterRoutes],
] as const) {
  protectedApi.use(`${prefix}/*`, requireSession, csrf())
  protectedApi.route(prefix, routes)
}

app.route("/api", protectedApi)
