import type { CollectorWaterResponse } from "../../../../../contracts/water"
import type { WaterLogRepository } from "../../db/repositories/water-logs"
import { assertDateBounds, type DateBounds } from "./date-bounds"

/** Lists the user's daily water totals oldest first for the collector HTTP route and the MCP tool, whether Water is on or off; throws the `INVALID_DATE` validation error for a malformed bound. */
export async function listCollectorWaterTotals(
  waterLogs: WaterLogRepository,
  { from, to }: DateBounds,
): Promise<CollectorWaterResponse> {
  assertDateBounds({ from, to })

  const items = await waterLogs.totalsPerDate({
    ...(from === null ? {} : { from }),
    ...(to === null ? {} : { to }),
  })

  return { count: items.length, filters: { from, to }, items }
}
