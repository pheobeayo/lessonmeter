"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, queryKeys, type SessionView } from "@/lib/api";

/**
 * Loads a session, then keeps it live over server-sent events.
 * Falls back to polling every 5 s if the stream drops.
 */
export function useSessionStream(id: string) {
  const queryClient = useQueryClient();
  const [streamOk, setStreamOk] = useState(false);

  const query = useQuery({
    queryKey: queryKeys.session(id),
    queryFn: () => api.session(id),
    refetchInterval: streamOk ? false : 5_000,
  });

  useEffect(() => {
    const source = new EventSource(api.eventsUrl(id));
    source.onopen = () => setStreamOk(true);
    source.onmessage = (event) => {
      const session = JSON.parse(event.data) as SessionView;
      queryClient.setQueryData(queryKeys.session(id), session);
    };
    source.onerror = () => setStreamOk(false);
    return () => source.close();
  }, [id, queryClient]);

  return { ...query, streamOk };
}

/** Current time, updated every second. Null until mounted so prerendering stays deterministic. */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, intervalMs);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [intervalMs]);
  return now;
}
