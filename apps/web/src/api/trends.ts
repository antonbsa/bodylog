import { request } from "./client"
import type { TrendsResponse } from "../../../../contracts/trends"

export function getTrends(): Promise<TrendsResponse> {
  return request<TrendsResponse>(
    "/api/trends",
    { method: "GET" },
    {
      action: "Atualize a página e tente novamente.",
      message: "Não foi possível carregar as tendências.",
    },
  )
}
