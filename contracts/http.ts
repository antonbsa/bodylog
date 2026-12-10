import * as z from "zod"

/** Body of every success response that has nothing to return. */
export const OkResponse = z.strictObject({ ok: z.literal(true) })
export type OkResponse = z.infer<typeof OkResponse>

export const ErrorStatusCode = z.union([
  z.literal(400),
  z.literal(401),
  z.literal(404),
  z.literal(405),
  z.literal(500),
  z.literal(503),
])
export type ErrorStatusCode = z.infer<typeof ErrorStatusCode>

/** Body of every error response, built by `AppError.toJSON()`. */
export const SerializedAppError = z.strictObject({
  action: z.string(),
  message: z.string(),
  name: z.string(),
  statusCode: ErrorStatusCode,
})
export type SerializedAppError = z.infer<typeof SerializedAppError>
