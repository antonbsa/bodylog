import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query"

import { isUnauthorizedError } from "@errors"
import { resetSessionCache } from "@/api/query-keys"

export function createQueryClient() {
  // A 401 means the session ended server-side; resetting shows the login screen instead of a per-screen error.
  const handleError = (error: unknown) => {
    if (isUnauthorizedError(error)) {
      resetSessionCache(queryClient)
    }
  }

  const queryClient: QueryClient = new QueryClient({
    mutationCache: new MutationCache({ onError: handleError }),
    queryCache: new QueryCache({ onError: handleError }),
    // Errors show at once (no retries), and resume refreshes go through useRefreshOnResume.
    defaultOptions: {
      // Writes fail at once offline and show their error, instead of pausing silently.
      mutations: { networkMode: "always" },
      queries: {
        // A restored cache must outlive its observers, or it is collected before the screen mounts.
        gcTime: Number.POSITIVE_INFINITY,
        // Offline, a query still tries once, so it fails into its cached data instead of pausing with no state.
        networkMode: "offlineFirst",
        refetchOnWindowFocus: false,
        retry: false,
      },
    },
  })

  return queryClient
}
