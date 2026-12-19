import { keepPreviousData, QueryClient } from "@tanstack/react-query";

import { shouldRetryQuery } from "./authUtils";

/**
 * Shared app-wide query cache. The auth provider clears stale/inactive queries
 * on login, logout and session expiry so a cached 401 from a previous session
 * can never be replayed as if it belonged to a freshly authenticated user.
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
