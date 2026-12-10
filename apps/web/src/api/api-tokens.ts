import type {
  ApiTokenListResponse,
  ApiTokenSummary,
  CreateApiTokenRequest,
  CreateApiTokenResponse,
} from "../../../../contracts/api-tokens"
import { request } from "./client"

export async function listApiTokens(): Promise<ApiTokenSummary[]> {
  const payload = await request<ApiTokenListResponse>(
    "/api/tokens",
    { method: "GET" },
    {
      action: "Atualize a página e tente novamente.",
      message: "Não foi possível carregar os tokens.",
    },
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
    {
      action: "Tente novamente.",
      message: "Não foi possível criar o token.",
    },
  )
}

export async function revokeApiToken(id: string): Promise<void> {
  await request<unknown>(
    `/api/tokens/${encodeURIComponent(id)}`,
    { method: "DELETE" },
    {
      action: "Tente novamente.",
      message: "Não foi possível revogar o token.",
    },
  )
}
