import { QueryClient } from "@tanstack/react-query";
import { apiClient } from "./apiClient";

export const QUERY_CACHE_MAX_AGE_MS = 1000 * 60 * 60 * 24; // 24 hours

export const HABIT_MUTATION_KEYS = {
  checkIn: ["habits", "checkIn"],
  saveNote: ["habits", "saveNote"],
};

export function checkInHabitMutationFn({ habitId, dateKey, completed, status = "done", note }) {
  if (completed) {
    const body = note ? { status, note } : { status };
    return apiClient.put(`/api/v1/habits/${habitId}/completions/${dateKey}`, body);
  }
  return apiClient.delete(`/api/v1/habits/${habitId}/completions/${dateKey}`);
}

export function registerMutationDefaults(client) {
  client.setMutationDefaults(HABIT_MUTATION_KEYS.checkIn, {
    mutationFn: checkInHabitMutationFn,
  });
  client.setMutationDefaults(HABIT_MUTATION_KEYS.saveNote, {
    mutationFn: checkInHabitMutationFn,
  });
}

const activeResumes = new WeakMap();

const unauthorizedCallbacks = new WeakMap();

export function setReplayUnauthorizedHandler(client, handler) {
  if (client && typeof handler === "function") {
    unauthorizedCallbacks.set(client, handler);
  }
}

export function resumePausedMutationsSafely(client, { onUnauthorized } = {}) {
  if (!client) return Promise.resolve();
  if (activeResumes.has(client)) return activeResumes.get(client);
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return Promise.resolve();
  }

  const run = (async () => {
    try {
      const pausedMutations = client
        .getMutationCache()
        .getAll()
        .filter((mutation) => mutation.state.isPaused);

      for (const mutation of pausedMutations) {
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          break;
        }
        try {
          await mutation.continue();
        } catch (error) {
          if (error?.status === 401) {
            const handler = onUnauthorized || unauthorizedCallbacks.get(client);
            handler?.(error);
            break;
          }
          if (typeof navigator !== "undefined" && navigator.onLine === false) {
            break;
          }
        }
      }
    } finally {
      activeResumes.delete(client);
    }
  })();

  activeResumes.set(client, run);
  return run;
}

export function createQueryClient() {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: QUERY_CACHE_MAX_AGE_MS,
        networkMode: "offlineFirst",
        retry: (failureCount, error) => {
          if (error?.status === 401 || error?.status === 403 || error?.status === 404) {
            return false;
          }
          return failureCount < 1;
        },
      },
      mutations: {
        networkMode: "online",
        retry: false,
      },
    },
  });

  registerMutationDefaults(client);

  const mutationCache = client.getMutationCache();
  mutationCache.resumePausedMutations = () => resumePausedMutationsSafely(client);
  client.resumePausedMutations = () => resumePausedMutationsSafely(client);

  return client;
}

export const queryClient = createQueryClient();
