import {
  persistQueryClientRestore,
  persistQueryClientSave,
  type PersistedClient,
  type Persister,
} from "@tanstack/react-query-persist-client"
import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it } from "vitest"

import {
  PERSIST_FORMAT_VERSION,
  persistOptions,
} from "../../apps/web/src/api/persist"
import {
  isPersistedQueryKey,
  queryKeys,
} from "../../apps/web/src/api/query-keys"
import { toIsoDate } from "../../apps/web/src/lib/date-format"

function memoryPersister(): Persister & {
  stored: () => PersistedClient | null
} {
  let stored: PersistedClient | null = null

  return {
    persistClient: (client) => {
      stored = client
    },
    removeClient: () => {
      stored = null
    },
    restoreClient: () => stored ?? undefined,
    stored: () => stored,
  }
}

describe("persisted query keys", () => {
  it.each([
    ["session user", queryKeys.sessionUser],
    ["dashboard", queryKeys.dashboard],
    ["API tokens", queryKeys.apiTokens],
    ["goal", queryKeys.goal],
    ["goal at a start date", queryKeys.goalAtStart("2026-06-01")],
    ["seven days", queryKeys.sevenDays],
    ["history weeks", queryKeys.historyWeeks],
    ["trends", queryKeys.trends],
    ["measurement by date", queryKeys.measurementByDate("2026-06-10")],
    ["previous measurement", queryKeys.previousMeasurement("2026-06-10")],
    ["month", queryKeys.measurementsOfMonth("2026-06-01")],
    ["water containers", queryKeys.waterContainers],
    ["today's water", queryKeys.waterToday("2026-06-10")],
  ])("persists %s", (_name, key) => {
    expect(isPersistedQueryKey(key)).toBe(true)
  })

  it.each([
    ["goal history", queryKeys.goalHistory],
    ["an unknown key", ["something-else"]],
    ["the bare measurements prefix", queryKeys.measurements],
    ["the bare water prefix", queryKeys.water],
  ])("does not persist %s", (_name, key) => {
    expect(isPersistedQueryKey(key)).toBe(false)
  })
})

describe("today's water key", () => {
  it("carries the date, so a cold open on another day starts from its own entry", () => {
    expect(queryKeys.waterToday("2026-06-10")).not.toEqual(
      queryKeys.waterToday("2026-06-11"),
    )
    expect(queryKeys.waterToday("2026-06-10")).toEqual([
      ...queryKeys.waterTodayPrefix,
      "2026-06-10",
    ])
  })
})

describe("persisted cache", () => {
  async function save(client: QueryClient, persister = memoryPersister()) {
    await persistQueryClientSave({
      buster: persistOptions.buster,
      dehydrateOptions: persistOptions.dehydrateOptions,
      persister,
      queryClient: client,
    })

    return persister
  }

  it("stores only allow-listed queries that succeeded", async () => {
    const client = new QueryClient()

    client.setQueryData(queryKeys.sessionUser, { id: "u1" })
    client.setQueryData(queryKeys.dashboard, { week: 1 })
    client.setQueryData(queryKeys.apiTokens, [{ id: "t1" }])
    client.setQueryData(queryKeys.goalHistory, [])
    await client
      .fetchQuery({
        queryFn: () => Promise.reject(new Error("offline")),
        queryKey: queryKeys.trends,
      })
      .catch(() => undefined)

    const persister = await save(client)
    const keys = persister
      .stored()
      ?.clientState.queries.map((query) => query.queryKey[0])

    expect(keys?.sort()).toEqual(["api-tokens", "dashboard", "session-user"])
  })

  it("never stores a signed-out session", async () => {
    const client = new QueryClient()

    client.setQueryData(queryKeys.sessionUser, null)

    const persister = await save(client)

    expect(persister.stored()?.clientState.queries).toEqual([])
  })

  it("restores into a new client when the format version matches", async () => {
    const source = new QueryClient()

    source.setQueryData(queryKeys.dashboard, { week: 1 })

    const persister = await save(source)
    const target = new QueryClient()

    await persistQueryClientRestore({
      buster: PERSIST_FORMAT_VERSION,
      maxAge: persistOptions.maxAge,
      persister,
      queryClient: target,
    })

    expect(target.getQueryData(queryKeys.dashboard)).toEqual({ week: 1 })
  })

  it("drops the stored cache when the format version changes", async () => {
    const source = new QueryClient()

    source.setQueryData(queryKeys.dashboard, { week: 1 })

    const persister = await save(source)
    const target = new QueryClient()

    await persistQueryClientRestore({
      buster: `${PERSIST_FORMAT_VERSION}-next`,
      maxAge: persistOptions.maxAge,
      persister,
      queryClient: target,
    })

    expect(target.getQueryData(queryKeys.dashboard)).toBeUndefined()
    expect(persister.stored()).toBeNull()
  })

  it("keeps a cache of any age, so an app unused for weeks still opens with data", async () => {
    const source = new QueryClient()

    source.setQueryData(queryKeys.dashboard, { week: 1 })

    const persister = await save(source)
    const stored = persister.stored()!

    persister.persistClient({
      ...stored,
      timestamp: Date.now() - 400 * 86_400_000,
    })

    const target = new QueryClient()

    await persistQueryClientRestore({
      buster: PERSIST_FORMAT_VERSION,
      maxAge: persistOptions.maxAge,
      persister,
      queryClient: target,
    })

    expect(target.getQueryData(queryKeys.dashboard)).toEqual({ week: 1 })
  })

  it("serves the 7-day records stored on one day to a cold open on the next", async () => {
    const records = [{ date: "2026-06-10" }]
    const source = new QueryClient()

    source.setQueryData(queryKeys.sevenDays, records)

    const persister = await save(source)
    const target = new QueryClient()

    await persistQueryClientRestore({
      buster: PERSIST_FORMAT_VERSION,
      maxAge: persistOptions.maxAge,
      persister,
      queryClient: target,
    })

    // Home reads the same key on June 11, so its overview has data offline.
    expect(target.getQueryData(queryKeys.sevenDays)).toEqual(records)
  })
})

describe("today's water on the device", () => {
  it("keeps only the current date's entry", async () => {
    const client = new QueryClient()
    const persister = memoryPersister()
    const now = new Date()

    client.setQueryData(queryKeys.waterToday(toIsoDate(now)), { totalMl: 1 })
    client.setQueryData(queryKeys.waterToday("2020-01-01"), { totalMl: 2 })
    await persistQueryClientSave({
      buster: persistOptions.buster,
      dehydrateOptions: persistOptions.dehydrateOptions,
      persister,
      queryClient: client,
    })

    expect(
      persister.stored()?.clientState.queries.map((query) => query.queryKey),
    ).toEqual([queryKeys.waterToday(toIsoDate(now))])
  })
})
