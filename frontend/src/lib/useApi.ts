"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "./api";

interface ApiState<T> {
  data: T | undefined;
  error: string | null;
  loading: boolean;
}

/**
 * Loads one block of data. Each block on a page calls this on its own, so a failed chart
 * never blocks the stat cards. Changing `path` cancels the request in flight. While a new
 * request runs, the previous data stays available, so the caller can dim it instead of
 * flashing a skeleton. Pass null to skip loading.
 */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<ApiState<T>>({ data: undefined, error: null, loading: path !== null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    setState((prev) => ({ data: prev.data, error: null, loading: true }));

    apiFetch<{ data: T }>(path, { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) setState({ data: res.data, error: null, loading: false });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message = err instanceof Error && err.message ? err.message : "This data could not be loaded.";
        setState((prev) => ({ data: prev.data, error: message, loading: false }));
      });

    return () => controller.abort();
  }, [path, attempt]);

  return {
    data: state.data,
    error: state.error,
    loading: state.loading,
    /** First load, nothing to show yet */
    initialLoading: state.loading && state.data === undefined,
    /** Reloading with older data still on screen */
    busy: state.loading && state.data !== undefined,
    retry: () => setAttempt((n) => n + 1),
  };
}
