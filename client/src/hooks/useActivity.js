import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../lib/apiClient";

export const activityKeys = {
  all: ["activity"],
  feed: ["activity", "feed"],
  completionsRange: (from, to) => ["completions", "range", from, to],
};

export function useActivity(options = {}) {
  const { enabled = true, ...rest } = options;
  return useQuery({
    queryKey: activityKeys.feed,
    queryFn: () => apiClient.get("/api/v1/me/activity"),
    enabled,
    staleTime: 30_000,
    ...rest,
  });
}

export function useCompletionsRange(from, to, options = {}) {
  const { enabled = true, ...rest } = options;
  const sp = new URLSearchParams();
  if (from) sp.set("from", from);
  if (to) sp.set("to", to);
  const qs = sp.toString();

  return useQuery({
    queryKey: activityKeys.completionsRange(from || null, to || null),
    queryFn: () => apiClient.get(`/api/v1/completions${qs ? `?${qs}` : ""}`),
    enabled: Boolean(from && to) && enabled,
    staleTime: 30_000,
    ...rest,
  });
}
