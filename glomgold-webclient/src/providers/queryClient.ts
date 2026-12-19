import { keepPreviousData, QueryClient } from "@tanstack/react-query";

import { shouldRetryQuery } from "./authUtils";

/**
 * App-wide query cache. The auth provider clears it on login, logout and
 * session expiry so a cached 401 from a previous session can never be replayed
 * as if it belonged to a freshly authenticated user.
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
