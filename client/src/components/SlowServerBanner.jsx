import { useEffect, useState } from "react";
import { getIsSlowServer, subscribeSlowServer } from "../lib/apiClient";
import { queryClient } from "../lib/queryClient";

export default function SlowServerBanner({ onRetry }) {
  const [isSlow, setIsSlow] = useState(() => getIsSlowServer());

  useEffect(() => {
    return subscribeSlowServer(setIsSlow);
  }, []);

  if (!isSlow) {
    return null;
  }

  function handleRetry() {
    if (typeof onRetry === "function") {
      onRetry();
      return;
    }
    queryClient.invalidateQueries();
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto max-w-7xl px-4 sm:px-8 pt-4"
    >
      <div className="rounded-2xl bg-accent-soft border border-accent-line px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
        <p className="text-xs sm:text-sm font-medium text-ink">
          Waking up the server — this can take up to 30–60 seconds on the free tier. Your cached habits are still available.
        </p>
        <button
          type="button"
          onClick={handleRetry}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-ink font-bold text-xs transition-colors shrink-0 cursor-pointer self-start sm:self-auto"
        >
          Retry
        </button>
      </div>
    </div>
  );
}
