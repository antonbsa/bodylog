import type {
  ApiTokenListResponse,
  ApiTokenSummary,
  CreateApiTokenRequest,
  CreateApiTokenResponse,
} from "@contracts/api-tokens"
import { request } from "@/api/client"

export async function listApiTokens(): Promise<ApiTokenSummary[]> {
  const payload = await request<ApiTokenListResponse>(
    "/api/tokens",
    { method: "GET" },
    "LOAD_API_TOKENS_FAILED",
  )

  return payload.items
}

export function createApiToken(name: string): Promise<CreateApiTokenResponse> {
  return request<CreateApiTokenResponse>(
    "/api/tokens",
    {
      body: JSON.stringify({ name } satisfies CreateApiTokenRequest),
      headers: { "content-type": "application/json" },
      method: "POST",
    },
    "CREATE_API_TOKEN_FAILED",
  )
}

export async function revokeApiToken(id: string): Promise<void> {
  await request<unknown>(
    `/api/tokens/${encodeURIComponent(id)}`,
    { method: "DELETE" },
    "REVOKE_API_TOKEN_FAILED",
  )
}
