import { useMutation, useQuery } from "@tanstack/react-query";
import { apiClient } from "../lib/apiClient";

export const aiKeys = {
  all: ["ai"],
  status: ["ai", "status"],
};

export function useAiStatus(options = {}) {
  return useQuery({
    queryKey: aiKeys.status,
    queryFn: () => apiClient.get("/api/v1/ai/status"),
    staleTime: 60_000,
    retry: false,
    ...options,
  });
}

export function useWeeklyNarrative() {
  return useMutation({
    mutationFn: () => apiClient.post("/api/v1/ai/weekly-narrative", {}),
  });
}

export function useAiCommand() {
  return useMutation({
    mutationFn: ({ prompt, history }) =>
      apiClient.post("/api/v1/ai/command", { prompt, history }),
  });
}

export function useSuggestSizing() {
  return useMutation({
    mutationFn: ({ name, schedule }) =>
      apiClient.post("/api/v1/ai/suggest-sizing", {
        name,
        ...(schedule ? { schedule } : {}),
      }),
  });
}
