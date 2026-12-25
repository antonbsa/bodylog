import * as z from "zod"
import { expect } from "vitest"

import {
  ApiTokenListResponse,
  CreateApiTokenResponse,
} from "../../contracts/api-tokens"
import { SessionResponse } from "../../contracts/auth"
import { WeeklyDashboard } from "../../contracts/dashboard"
import {
  GoalListResponse,
  GoalResponse,
  GoalSaveResponse,
} from "../../contracts/goals"
import { HistoryWeeksPage } from "../../contracts/history"
import {
  type ErrorStatusCode,
  OkResponse,
  SerializedAppError,
} from "../../contracts/http"
import {
  CollectorMeasurementsResponse,
  CsvImportPreview,
  CsvImportResult,
  MeasurementListResponse,
  MeasurementLookup,
  MeasurementSaveResponse,
} from "../../contracts/measurements"
import {
  PushSubscriptionResponse,
  VapidPublicKeyResponse,
} from "../../contracts/push"
import { TrendsResponse } from "../../contracts/trends"
import {
  CollectorWaterResponse,
  WaterContainerListResponse,
  WaterContainerResponse,
  WaterLogResponse,
  WaterTodayResponse,
} from "../../contracts/water"

/**
 * The JSON body contract of each success status of every route of `app`; an error status of any route is a `SerializedAppError`.
 * A route without a JSON body (redirect, HTML, CSV, Markdown, MCP's own protocol) has an empty entry.
 */
export const RESPONSE_CONTRACTS = {
  "GET /api/health": { 200: OkResponse },
  "GET /import-format.md": {},
  "ALL /mcp": {},
  "GET /api/auth/github": {},
  "GET /api/auth/github/callback": {},
  "GET /api/auth/google": {},
  "GET /api/auth/google/callback": {},
  "GET /api/auth/session": { 200: SessionResponse },
  "POST /api/auth/logout": { 200: OkResponse },
  "POST /api/auth/dev-login": { 200: SessionResponse },
  "GET /api/collector/measurements": { 200: CollectorMeasurementsResponse },
  "GET /api/collector/water": { 200: CollectorWaterResponse },
  "GET /api/measurements": { 200: MeasurementListResponse },
  "GET /api/measurements/by-date/:date": { 200: MeasurementLookup },
  "PUT /api/measurements/by-date/:date": { 200: MeasurementSaveResponse },
  "DELETE /api/measurements/:id": { 200: OkResponse },
  "GET /api/dashboard/weekly": { 200: WeeklyDashboard },
  "GET /api/goal": { 200: GoalResponse },
  "PUT /api/goal": { 200: GoalSaveResponse },
  "DELETE /api/goal": { 200: OkResponse },
  "GET /api/goals": { 200: GoalListResponse },
  "GET /api/history/weeks": { 200: HistoryWeeksPage },
  "GET /api/trends": { 200: TrendsResponse },
  "GET /api/export/csv": {},
  "POST /api/import/csv/preview": { 200: CsvImportPreview },
  "POST /api/import/csv": { 200: CsvImportResult },
  "PATCH /api/me": { 200: SessionResponse },
  "DELETE /api/me": { 200: OkResponse },
  "GET /api/push/vapid-public-key": { 200: VapidPublicKeyResponse },
  "POST /api/push-subscriptions": { 200: PushSubscriptionResponse },
  "DELETE /api/push-subscriptions": { 200: OkResponse },
  "GET /api/water/containers": { 200: WaterContainerListResponse },
  "POST /api/water/containers": { 201: WaterContainerResponse },
  "PATCH /api/water/containers/:id": { 200: WaterContainerResponse },
  "DELETE /api/water/containers/:id": { 200: OkResponse },
  "PUT /api/water/containers/:id/default": { 200: OkResponse },
  "PUT /api/water/logs/:id": { 200: WaterLogResponse },
  "DELETE /api/water/logs/:id": { 200: OkResponse },
  "GET /api/water/today": { 200: WaterTodayResponse },
  "GET /api/tokens": { 200: ApiTokenListResponse },
  "POST /api/tokens": { 201: CreateApiTokenResponse },
  "DELETE /api/tokens/:id": { 200: OkResponse },
} as const satisfies Record<string, Partial<Record<number, z.ZodType>>>

type Registry = typeof RESPONSE_CONTRACTS
/** A `METHOD /path` key of `app`, as `app.routes` lists it. */
export type ResponseRoute = keyof Registry

type BodyOf<
  R extends ResponseRoute,
  S extends number,
> = S extends ErrorStatusCode
  ? SerializedAppError
  : Registry[R] extends infer Entry
    ? S extends keyof Entry
      ? Entry[S] extends z.ZodType
        ? z.output<Entry[S]>
        : never
      : never
    : never

/** The statuses `route` can be read with: its success statuses and every error status. */
type StatusOf<R extends ResponseRoute> =
  | Extract<keyof Registry[R], number>
  | ErrorStatusCode

/** Asserts the status and JSON content type of `response`, parses its whole body with the contract of `route` at `status`, and returns it typed. */
export async function readBody<R extends ResponseRoute, S extends StatusOf<R>>(
  response: Response,
  route: R,
  status: S,
): Promise<BodyOf<R, S>> {
  const label = `${route} -> ${status}`

  expect(response.status, `${label}: status`).toBe(status)
  expect(
    response.headers.get("content-type"),
    `${label}: content type`,
  ).toMatch(/^application\/json/)

  const contracts: Partial<Record<number, z.ZodType>> =
    RESPONSE_CONTRACTS[route]
  const schema = status >= 400 ? SerializedAppError : contracts[status]

  if (!schema) {
    throw new Error(`${label}: the registry has no contract for this status`)
  }

  const result = schema.safeParse(await response.json())

  expect(
    result.success,
    `${label}: body breaks its contract\n${result.error ? z.prettifyError(result.error) : ""}`,
  ).toBe(true)

  if (status >= 400) {
    expect(
      (result.data as SerializedAppError).statusCode,
      `${label}: statusCode of the error body`,
    ).toBe(status)
  }

  return result.data as BodyOf<R, S>
}
