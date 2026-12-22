import type {
  WaterContainer,
  WaterContainerInput,
  WaterContainerListResponse,
  WaterContainerResponse,
  WaterContainerUpdate,
  WaterLogInput,
  WaterTodayResponse,
} from "@contracts/water"
import { request } from "@/api/client"

const JSON_HEADERS = { "content-type": "application/json" }

/** The account's containers: the default first, then by capacity. */
export async function getWaterContainers(): Promise<WaterContainer[]> {
  const payload = await request<WaterContainerListResponse>(
    "/api/water/containers",
    { method: "GET" },
    "LOAD_WATER_FAILED",
  )

  return payload.items
}

export async function createWaterContainer(
  input: WaterContainerInput,
): Promise<WaterContainer> {
  const payload = await request<WaterContainerResponse>(
    "/api/water/containers",
    {
      body: JSON.stringify(input),
      headers: JSON_HEADERS,
      method: "POST",
    },
    "SAVE_WATER_FAILED",
  )

  return payload.container
}

export async function updateWaterContainer(
  id: string,
  update: WaterContainerUpdate,
): Promise<WaterContainer> {
  const payload = await request<WaterContainerResponse>(
    `/api/water/containers/${encodeURIComponent(id)}`,
    {
      body: JSON.stringify(update),
      headers: JSON_HEADERS,
      method: "PATCH",
    },
    "SAVE_WATER_FAILED",
  )

  return payload.container
}

export async function makeWaterContainerDefault(id: string): Promise<void> {
  await request<unknown>(
    `/api/water/containers/${encodeURIComponent(id)}/default`,
    { method: "PUT" },
    "SAVE_WATER_FAILED",
  )
}

export async function deleteWaterContainer(id: string): Promise<void> {
  await request<unknown>(
    `/api/water/containers/${encodeURIComponent(id)}`,
    { method: "DELETE" },
    "SAVE_WATER_FAILED",
  )
}

/** Today's logs (oldest first) and their sum, for the account's local date. */
export function getWaterToday(): Promise<WaterTodayResponse> {
  return request<WaterTodayResponse>(
    "/api/water/today",
    { method: "GET" },
    "LOAD_WATER_FAILED",
  )
}

/** Idempotent on `id`, so a retry never doubles a drink. A negative amount removes water. */
export async function putWaterLog(
  id: string,
  input: WaterLogInput,
): Promise<void> {
  await request<unknown>(
    `/api/water/logs/${encodeURIComponent(id)}`,
    { body: JSON.stringify(input), headers: JSON_HEADERS, method: "PUT" },
    "SAVE_WATER_FAILED",
  )
}

export async function deleteWaterLog(id: string): Promise<void> {
  await request<unknown>(
    `/api/water/logs/${encodeURIComponent(id)}`,
    { method: "DELETE" },
    "SAVE_WATER_FAILED",
  )
}
