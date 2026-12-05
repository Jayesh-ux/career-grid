/**
 * React Query configuration.
 * Create QueryClient and default options.
 */

import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 10, // 10 minutes (was cacheTime)
      // A 4xx (e.g. "profile not found" before the user has created one) will not
      // change on retry; only retry network/5xx failures.
      retry: (failureCount, error) => {
        const status = (error as { response?: { status?: number } })?.response?.status;
        if (status && status >= 400 && status < 500) return false;
        return failureCount < 1;
      },
      refetchOnWindowFocus: false,
    },
    mutations: {
      // Never replay a POST/PUT automatically: a retried submit can create duplicates.
      retry: 0,
    },
  },
});
