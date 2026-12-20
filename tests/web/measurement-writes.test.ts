import { QueryClient } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  deleteMeasurementOfDate,
  saveMeasurementOfDate,
} from "../../apps/web/src/api/measurement-writes"
import { queryKeys } from "../../apps/web/src/api/query-keys"

const api = vi.hoisted(() => ({
  deleteMeasurement: vi.fn(),
  getMeasurementByDate: vi.fn(),
  saveMeasurementByDate: vi.fn(),
}))
const store = vi.hoisted(() => ({
  queueDelete: vi.fn(),
  queueSave: vi.fn(),
  shouldQueueWrite: vi.fn(),
}))

vi.mock("../../apps/web/src/api/measurements", () => api)
vi.mock("../../apps/web/src/api/outbox-store", () => store)

const DATE = "2026-06-10"

describe("measurement writes by date", () => {
  let queryClient: QueryClient

  beforeEach(() => {
    vi.resetAllMocks()
    queryClient = new QueryClient()
    store.shouldQueueWrite.mockReturnValue(false)
  })

  it("sends a save and refreshes Home's data", async () => {
    const refetch = vi.spyOn(queryClient, "refetchQueries")

    await expect(
      saveMeasurementOfDate(queryClient, DATE, { weightKg: 80 }),
    ).resolves.toBe("sent")

    expect(api.saveMeasurementByDate).toHaveBeenCalledWith(DATE, {
      weightKg: 80,
    })
    expect(refetch).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: queryKeys.dashboard }),
    )
    expect(store.queueSave).not.toHaveBeenCalled()
  })

  it("queues a save when the outbox must take it", async () => {
    store.shouldQueueWrite.mockReturnValue(true)

    await expect(
      saveMeasurementOfDate(queryClient, DATE, { weightKg: 80 }),
    ).resolves.toBe("queued")

    expect(store.queueSave).toHaveBeenCalledWith(queryClient, DATE, {
      weightKg: 80,
    })
    expect(api.saveMeasurementByDate).not.toHaveBeenCalled()
  })

  it("queues a save when the connection drops mid-request", async () => {
    api.saveMeasurementByDate.mockRejectedValue(new TypeError("offline"))

    await expect(
      saveMeasurementOfDate(queryClient, DATE, { weightKg: 80 }),
    ).resolves.toBe("queued")

    expect(store.queueSave).toHaveBeenCalledOnce()
  })

  it("rethrows an API refusal without queueing it", async () => {
    const refusal = new Error("rejected")
    api.saveMeasurementByDate.mockRejectedValue(refusal)

    await expect(
      saveMeasurementOfDate(queryClient, DATE, { weightKg: 80 }),
    ).rejects.toBe(refusal)

    expect(store.queueSave).not.toHaveBeenCalled()
  })

  it("deletes by the cached id of the date", async () => {
    queryClient.setQueryData(queryKeys.measurementByDate(DATE), {
      heightCm: null,
      item: { id: "m1" },
    })

    await expect(deleteMeasurementOfDate(queryClient, DATE)).resolves.toBe(
      "sent",
    )

    expect(api.deleteMeasurement).toHaveBeenCalledWith("m1")
    expect(api.getMeasurementByDate).not.toHaveBeenCalled()
  })

  it("looks the id up when the date is not cached", async () => {
    api.getMeasurementByDate.mockResolvedValue({
      heightCm: null,
      item: { id: "m2" },
    })

    await deleteMeasurementOfDate(queryClient, DATE)

    expect(api.deleteMeasurement).toHaveBeenCalledWith("m2")
  })

  it("sends nothing for a date with no record on the server", async () => {
    api.getMeasurementByDate.mockResolvedValue(null)

    await expect(deleteMeasurementOfDate(queryClient, DATE)).resolves.toBe(
      "sent",
    )

    expect(api.deleteMeasurement).not.toHaveBeenCalled()
  })

  it("queues a delete without looking the id up", async () => {
    store.shouldQueueWrite.mockReturnValue(true)

    await expect(deleteMeasurementOfDate(queryClient, DATE)).resolves.toBe(
      "queued",
    )

    expect(store.queueDelete).toHaveBeenCalledWith(queryClient, DATE)
    expect(api.getMeasurementByDate).not.toHaveBeenCalled()
  })
})
