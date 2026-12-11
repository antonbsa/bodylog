import type { QueryClient } from "@tanstack/react-query"
import { describe, expect, it } from "vitest"

import { createQueryClient } from "../../apps/web/src/api/query-client"
import { queryKeys } from "../../apps/web/src/api/query-keys"
import {
  ApiError,
  InternalServerError,
  UnauthorizedError,
  ValidationError,
} from "../../infra/errors"

const unauthorized = () => new ApiError(new UnauthorizedError().toJSON())

function seed() {
  const queryClient = createQueryClient()

  queryClient.setQueryData(queryKeys.sessionUser, { id: "u1" })
  queryClient.setQueryData(queryKeys.dashboard, { weight: 80 })

  return queryClient
}

async function failQuery(queryClient: QueryClient, error: unknown) {
  await queryClient
    .fetchQuery({
      queryFn: () => Promise.reject(error),
      queryKey: queryKeys.goal,
    })
    .catch(() => undefined)
}

async function failMutation(queryClient: QueryClient, error: unknown) {
  await queryClient
    .getMutationCache()
    .build(queryClient, { mutationFn: () => Promise.reject(error) })
    .execute(undefined)
    .catch(() => undefined)
}

function expectReset(queryClient: QueryClient) {
  expect(queryClient.getQueryData(queryKeys.sessionUser)).toBeNull()
  expect(queryClient.getQueryData(queryKeys.dashboard)).toBeUndefined()
  expect(queryClient.getMutationCache().getAll()).toHaveLength(0)
}

function expectIntact(queryClient: QueryClient) {
  expect(queryClient.getQueryData(queryKeys.sessionUser)).toEqual({ id: "u1" })
  expect(queryClient.getQueryData(queryKeys.dashboard)).toEqual({ weight: 80 })
}

describe("createQueryClient", () => {
  it("resets the cache when a query fails with 401", async () => {
    const queryClient = seed()

    await failQuery(queryClient, unauthorized())

    expectReset(queryClient)
  })

  it("resets the cache when a mutation fails with 401", async () => {
    const queryClient = seed()

    await failMutation(queryClient, unauthorized())

    expectReset(queryClient)
  })

  it.each([
    ["500 ApiError", new ApiError(new InternalServerError().toJSON())],
    ["400 ApiError", new ApiError(new ValidationError().toJSON())],
    ["network TypeError", new TypeError("Failed to fetch")],
  ])("keeps the cache on a %s", async (_name, error) => {
    const queryClient = seed()

    await failQuery(queryClient, error)
    expectIntact(queryClient)

    await failMutation(queryClient, error)
    expectIntact(queryClient)
    expect(queryClient.getMutationCache().getAll()).toHaveLength(1)
  })
})
