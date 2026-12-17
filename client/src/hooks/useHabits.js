import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiClient } from "../lib/apiClient";
import { HABIT_MUTATION_KEYS, checkInHabitMutationFn } from "../lib/queryClient";

export const habitKeys = {
  all: ["habits"],
  lists: () => ["habits", "list"],
  list: (params) => ["habits", "list", params],
  completions: (habitId, range) =>
    range ? ["habits", "completions", habitId, range] : ["habits", "completions", habitId],
  overview: (range) => ["stats", "overview", range],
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

export function useHabitCompletions(habitId, options = {}) {
  const normalized =
    typeof options === "boolean" ? { enabled: options } : options || {};
  const { from, to, enabled = true } = normalized;

  const sp = new URLSearchParams();
  if (from) sp.set("from", from);
  if (to) sp.set("to", to);
  const qs = sp.toString();
  const rangeKey = from || to ? { from: from || null, to: to || null } : undefined;

  return useQuery({
    queryKey: habitKeys.completions(habitId, rangeKey),
    queryFn: () =>
      apiClient.get(`/api/v1/habits/${habitId}/completions${qs ? `?${qs}` : ""}`),
    enabled: Boolean(habitId) && enabled,
  });
}

export function useOverviewStats(range = 30) {
  return useQuery({
    queryKey: habitKeys.overview(range),
    queryFn: () => apiClient.get(`/api/v1/stats/overview?range=${range}`),
  });
}

export function useCreateHabit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ name, frequency, schedule, minVersion, category, color, icon, reminder }) => {
      const payload = {
        name,
        schedule: schedule || scheduleFromFrequency(frequency),
      };
      if (typeof minVersion === "string" && minVersion.trim() !== "") {
        payload.minVersion = minVersion.trim();
      }
      if (typeof category === "string" && category.trim() !== "") {
        payload.category = category.trim();
      }
      if (typeof color === "string" && color.trim() !== "") {
        payload.color = color.trim();
      }
      if (typeof icon === "string" && icon.trim() !== "") {
        payload.icon = icon.trim();
      }
      if (reminder !== undefined) {
        payload.reminder = reminder;
      }
      return apiClient.post("/api/v1/habits", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: habitKeys.all });
      queryClient.invalidateQueries({ queryKey: ["stats", "overview"] });
      queryClient.invalidateQueries({ queryKey: ["completions", "range"] });
      queryClient.invalidateQueries({ queryKey: ["activity"] });
    },
    onError: (error) => {
      toast.error(error?.message || "Failed to create habit");
    },
  });
}

export function useUpdateHabit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, name, frequency, schedule, minVersion, category, color, icon, archived, archivedAt, reminder }) => {
      const payload = {};
      if (name !== undefined) payload.name = name;
      if (schedule !== undefined) {
        payload.schedule = schedule;
      } else if (frequency !== undefined) {
        payload.schedule = scheduleFromFrequency(frequency);
      }
      if (minVersion !== undefined) {
        payload.minVersion = minVersion === null || minVersion.trim() === "" ? null : minVersion.trim();
      }
      if (category !== undefined) {
        payload.category = category === null || category.trim() === "" ? null : category.trim();
      }
      if (color !== undefined) {
        payload.color = color === null || color.trim() === "" ? null : color.trim();
      }
      if (icon !== undefined) {
        payload.icon = icon === null || icon.trim() === "" ? null : icon.trim();
      }
      if (archived !== undefined) payload.archived = archived;
      if (archivedAt !== undefined) payload.archivedAt = archivedAt;
      if (reminder !== undefined) payload.reminder = reminder;
      return apiClient.put(`/api/v1/habits/${id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: habitKeys.all });
      queryClient.invalidateQueries({ queryKey: ["stats", "overview"] });
      queryClient.invalidateQueries({ queryKey: ["completions", "range"] });
      queryClient.invalidateQueries({ queryKey: ["activity"] });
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
      queryClient.invalidateQueries({ queryKey: ["stats", "overview"] });
      queryClient.invalidateQueries({ queryKey: ["completions", "range"] });
      queryClient.invalidateQueries({ queryKey: ["activity"] });
    },
    onError: (error) => {
      toast.error(error?.message || "Failed to delete habit");
    },
  });
}

export function useCheckInHabit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: HABIT_MUTATION_KEYS.checkIn,
    mutationFn: checkInHabitMutationFn,
    onMutate: async ({ habitId, completed, status = "done" }) => {
      await queryClient.cancelQueries({ queryKey: habitKeys.lists() });

      const previousQueries = queryClient.getQueriesData({ queryKey: habitKeys.lists() });

      queryClient.setQueriesData({ queryKey: habitKeys.lists() }, (old) => {
        if (!old || !Array.isArray(old.data)) return old;
        return {
          ...old,
          data: old.data.map((item) => {
            if (item._id !== habitId) return item;
            const prevStreak = item.currentStreak ?? item.streak ?? 0;
            const isPeriodBased =
              item.schedule?.type === "timesPerWeek" ||
              item.schedule?.type === "timesPerMonth";

            if (completed && status === "skipped") {
              return {
                ...item,
                doneToday: false,
                skippedToday: true,
              };
            }

            if (completed) {
              const nextStreak = item.doneToday ? prevStreak : prevStreak + 1;
              const nextPeriodProgress =
                isPeriodBased && item.periodProgress
                  ? {
                      ...item.periodProgress,
                      completed: item.doneToday
                        ? item.periodProgress.completed
                        : item.periodProgress.completed + 1,
                    }
                  : item.periodProgress;

              return {
                ...item,
                doneToday: true,
                skippedToday: false,
                currentStreak: nextStreak,
                bestStreak: Math.max(item.bestStreak ?? 0, nextStreak),
                periodProgress: nextPeriodProgress,
              };
            }

            // Uncheck / undo (DELETE)
            const nextStreak = item.doneToday ? Math.max(0, prevStreak - 1) : prevStreak;
            const nextPeriodProgress =
              isPeriodBased && item.periodProgress && item.doneToday
                ? {
                    ...item.periodProgress,
                    completed: Math.max(0, item.periodProgress.completed - 1),
                  }
                : item.periodProgress;

            return {
              ...item,
              doneToday: false,
              skippedToday: false,
              currentStreak: nextStreak,
              periodProgress: nextPeriodProgress,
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
      queryClient.invalidateQueries({ queryKey: ["stats", "overview"] });
      queryClient.invalidateQueries({ queryKey: ["completions", "range"] });
      queryClient.invalidateQueries({ queryKey: ["activity"] });
      if (variables?.habitId) {
        queryClient.invalidateQueries({ queryKey: habitKeys.completions(variables.habitId) });
      }
    },
  });
}
