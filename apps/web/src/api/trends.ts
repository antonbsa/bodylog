import { request } from "@/api/client"
import type { TrendsResponse } from "@contracts/trends"

export function getTrends(): Promise<TrendsResponse> {
  return request<TrendsResponse>(
    "/api/trends",
    { method: "GET" },
    "LOAD_TRENDS_FAILED",
  )
}
