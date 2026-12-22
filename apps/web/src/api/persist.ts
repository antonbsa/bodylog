import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister"
import type { PersistQueryClientOptions } from "@tanstack/react-query-persist-client"
import { del, get, set } from "idb-keyval"

import { isPersistedQueryKey, queryKeys } from "@/api/query-keys"
import { getTodayIsoDate } from "@/lib/date-format"

/** Bump when a persisted query's data changes shape; a different version drops the stored cache, a deploy alone does not (ADR 0063). */
export const PERSIST_FORMAT_VERSION = "1"

const CACHE_KEY = "bodylog-query-cache"

export const queryPersister = createAsyncStoragePersister({
  key: CACHE_KEY,
  storage: {
    getItem: (key) => get<string>(key),
    removeItem: (key) => del(key),
    setItem: (key, value) => set(key, value),
  },
})

/** Each day adds a today's-water entry nothing else removes; what is still unsynced lives in the Water queue. */
function isPastWaterDay([root, second, date]: readonly unknown[]) {
  const [water, today] = queryKeys.waterTodayPrefix

  return root === water && second === today && date !== getTodayIsoDate()
}

export const persistOptions: Omit<PersistQueryClientOptions, "queryClient"> = {
  buster: PERSIST_FORMAT_VERSION,
  dehydrateOptions: {
    shouldDehydrateQuery: (query) =>
      query.state.status === "success" &&
      isPersistedQueryKey(query.queryKey) &&
      !isPastWaterDay(query.queryKey) &&
      // A signed-out session is never stored, so a cold open offline after sign-out has no user to show.
      !(query.queryKey[0] === queryKeys.sessionUser[0] && !query.state.data),
  },
  // Last-known data stays useful for as long as the device keeps it; only the format version retires it.
  maxAge: Number.POSITIVE_INFINITY,
  persister: queryPersister,
}
