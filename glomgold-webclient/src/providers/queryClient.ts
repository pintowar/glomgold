import { keepPreviousData, QueryClient } from "@tanstack/react-query";

import { shouldRetryQuery } from "./authUtils";

/**
 * Shared query cache. Exported so `authProvider` can drop every cached query
 * (data and error states) on login/logout: Refine's own logout only
 * invalidates, which leaves stale 401 errors in the cache that would re-fire
 * `onError` and log the freshly signed-in user out again.
 *
 * Refine only injects `refetchOnWindowFocus`/`placeholderData` defaults when it
 * creates the client itself, so they are mirrored here.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      placeholderData: keepPreviousData,
      retry: (failureCount, error) => shouldRetryQuery(failureCount, error),
    },
  },
});
