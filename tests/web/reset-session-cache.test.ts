import { MutationObserver, QueryClient } from "@tanstack/react-query"
import { describe, expect, it } from "vitest"

import { queryKeys, resetSessionCache } from "../../apps/web/src/api/query-keys"

describe("resetSessionCache", () => {
  it("nulls the session user and drops every other query and mutation", async () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(queryKeys.sessionUser, { id: "u1" })
    queryClient.setQueryData(queryKeys.dashboard, { weight: 80 })
    await new MutationObserver(queryClient, {
      mutationFn: async () => "ok",
    }).mutate()

    resetSessionCache(queryClient)

    expect(queryClient.getQueryData(queryKeys.sessionUser)).toBeNull()
    expect(queryClient.getQueryData(queryKeys.dashboard)).toBeUndefined()
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0)
  })
})
