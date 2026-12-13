import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiClient } from "../lib/apiClient";

export const calendarKeys = {
  all: ["calendar"],
  weeklyReview: ["stats", "weekly-review"],
};

export function useWeeklyReview(options = {}) {
  return useQuery({
    queryKey: calendarKeys.weeklyReview,
    queryFn: () => apiClient.get("/api/v1/stats/weekly-review"),
    ...options,
  });
}

export function useRotateCalendarToken() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => apiClient.post("/api/v1/calendar/token", {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: calendarKeys.all });
    },
    onError: (error) => {
      toast.error(error?.message || "Failed to generate calendar feed link");
    },
  });
}

export function useRevokeCalendarToken() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => apiClient.delete("/api/v1/calendar/token"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: calendarKeys.all });
    },
    onError: (error) => {
      toast.error(error?.message || "Failed to revoke calendar feed link");
    },
  });
}
