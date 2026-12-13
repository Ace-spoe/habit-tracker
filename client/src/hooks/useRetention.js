import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiClient } from "../lib/apiClient";

export function useRestartSmaller() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ habitId, minVersion, name, schedule, dismissOnly } = {}) => {
      const payload = {};
      if (minVersion !== undefined) {
        if (typeof minVersion === "string" && minVersion.trim() !== "") {
          payload.minVersion = minVersion.trim();
        }
      }
      if (typeof name === "string" && name.trim() !== "") {
        payload.name = name.trim();
      }
      if (schedule !== undefined) {
        payload.schedule = schedule;
      }
      if (dismissOnly !== undefined) {
        payload.dismissOnly = Boolean(dismissOnly);
      }
      return apiClient.post(`/api/v1/habits/${habitId}/restart-smaller`, payload);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["habits"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
      if (variables?.dismissOnly) {
        toast.success("Keeping your current plan for today.");
      } else {
        toast.success("Restarting smaller — one small step at a time.");
      }
    },
    onError: (error) => {
      toast.error(error?.message || "Could not update your habit plan.");
    },
  });
}
