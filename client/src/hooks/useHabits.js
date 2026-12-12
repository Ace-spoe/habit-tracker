import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiClient } from "../lib/apiClient";

export const habitKeys = {
  all: ["habits"],
  lists: () => ["habits", "list"],
  list: (params) => ["habits", "list", params],
  completions: (habitId) => ["habits", "completions", habitId],
};

export function scheduleFromFrequency(frequency) {
  if (frequency === "weekly") return { type: "timesPerWeek", target: 1 };
  if (frequency === "monthly") return { type: "timesPerMonth", target: 1 };
  return { type: "daily" };
}

export function frequencyFromHabit(habit) {
  if (habit?.schedule?.type === "timesPerWeek" || habit?.schedule?.type === "weekdays") {
    return "weekly";
  }
  if (habit?.schedule?.type === "timesPerMonth") {
    return "monthly";
  }
  return habit?.frequency || "daily";
}

function buildHabitsQueryString(params = {}) {
  const sp = new URLSearchParams();
  if (params.search) sp.set("search", params.search);
  if (params.category) sp.set("category", params.category);
  if (params.archived) sp.set("archived", params.archived);
  if (params.sortBy) sp.set("sortBy", params.sortBy);
  if (params.sortOrder) sp.set("sortOrder", params.sortOrder);
  if (params.page) sp.set("page", String(params.page));
  if (params.limit) sp.set("limit", String(params.limit));
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export function useHabits(params = {}) {
  return useQuery({
    queryKey: habitKeys.list(params),
    queryFn: () => apiClient.get(`/api/v1/habits${buildHabitsQueryString(params)}`),
  });
}

export function useHabitCompletions(habitId, enabled = true) {
  return useQuery({
    queryKey: habitKeys.completions(habitId),
    queryFn: () => apiClient.get(`/api/v1/habits/${habitId}/completions`),
    enabled: Boolean(habitId) && enabled,
  });
}

export function useCreateHabit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ name, frequency, schedule }) =>
      apiClient.post("/api/v1/habits", {
        name,
        schedule: schedule || scheduleFromFrequency(frequency),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: habitKeys.all });
    },
    onError: (error) => {
      toast.error(error?.message || "Failed to create habit");
    },
  });
}

export function useUpdateHabit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, name, frequency, schedule }) =>
      apiClient.put(`/api/v1/habits/${id}`, {
        name,
        schedule: schedule || scheduleFromFrequency(frequency),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: habitKeys.all });
    },
    onError: (error) => {
      toast.error(error?.message || "Failed to update habit");
    },
  });
}

export function useDeleteHabit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id) => apiClient.delete(`/api/v1/habits/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: habitKeys.all });
    },
    onError: (error) => {
      toast.error(error?.message || "Failed to delete habit");
    },
  });
}

export function useCheckInHabit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ habitId, dateKey, completed, status = "done", note }) => {
      if (completed) {
        const body = note ? { status, note } : { status };
        return apiClient.put(`/api/v1/habits/${habitId}/completions/${dateKey}`, body);
      }
      return apiClient.delete(`/api/v1/habits/${habitId}/completions/${dateKey}`);
    },
    onMutate: async ({ habitId, completed }) => {
      await queryClient.cancelQueries({ queryKey: habitKeys.lists() });

      const previousQueries = queryClient.getQueriesData({ queryKey: habitKeys.lists() });

      queryClient.setQueriesData({ queryKey: habitKeys.lists() }, (old) => {
        if (!old || !Array.isArray(old.data)) return old;
        return {
          ...old,
          data: old.data.map((item) => {
            if (item._id !== habitId) return item;
            const prevStreak = item.currentStreak ?? item.streak ?? 0;
            const nextStreak = completed ? prevStreak + 1 : Math.max(0, prevStreak - 1);
            return {
              ...item,
              doneToday: completed,
              currentStreak: nextStreak,
              bestStreak: Math.max(item.bestStreak ?? 0, nextStreak),
            };
          }),
        };
      });

      return { previousQueries };
    },
    onError: (error, _variables, context) => {
      context?.previousQueries?.forEach(([queryKey, data]) => {
        queryClient.setQueryData(queryKey, data);
      });
      toast.error(error?.message || "Failed to update habit completion");
    },
    onSettled: (_data, _error, variables) => {
      queryClient.invalidateQueries({ queryKey: habitKeys.lists() });
      if (variables?.habitId) {
        queryClient.invalidateQueries({ queryKey: habitKeys.completions(variables.habitId) });
      }
    },
  });
}
