import * as z from "zod"

import { normalizeApiTokenName } from "../domain/api-token"

/** A personal API token as listed; the plaintext token is never part of it. */
export const ApiTokenSummary = z.strictObject({
  id: z.string(),
  name: z.string(),
  /** The token's last four characters, so the user can tell tokens apart. */
  lastFour: z.string(),
  createdAt: z.string(),
  lastUsedAt: z.string().nullable(),
})
export type ApiTokenSummary = z.infer<typeof ApiTokenSummary>

/** Response of `GET /api/tokens`. */
export const ApiTokenListResponse = z.strictObject({
  items: z.array(ApiTokenSummary),
})
export type ApiTokenListResponse = z.infer<typeof ApiTokenListResponse>

/** Body of `POST /api/tokens`; parsing trims the name. */
export const CreateApiTokenRequest = z.object({
  name: z.string().transform((value, ctx) => {
    const name = normalizeApiTokenName(value)

    if (name === null) {
      ctx.addIssue({ code: "custom" })

      return z.NEVER
    }

    return name
  }),
})
export type CreateApiTokenRequest = z.input<typeof CreateApiTokenRequest>

/** Response of `POST /api/tokens`, the only one that carries the plaintext token. */
export const CreateApiTokenResponse = z.strictObject({
  item: ApiTokenSummary,
  token: z.string(),
})
export type CreateApiTokenResponse = z.infer<typeof CreateApiTokenResponse>
