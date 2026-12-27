import { useEffect, useState } from "react";
import { useIsMutating, useMutationState } from "@tanstack/react-query";
import { Check, RefreshCw, WifiOff } from "lucide-react";

export default function SyncStatusChip() {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  const mutatingCount = useIsMutating();
  const pendingStates = useMutationState({
    filters: { status: "pending" },
    select: (mutation) => Boolean(mutation.state.isPaused),
  });

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const pendingCount = pendingStates.length;
  const activeCount =
    pendingStates.filter((isPaused) => !isPaused).length +
    (mutatingCount > 0 && pendingStates.length === 0 ? mutatingCount : 0);

  let state = "synced";
  if (!isOnline) {
    state = "offline";
  } else if (activeCount > 0 || pendingCount > 0) {
    state = "syncing";
  }

  const pendingSuffix = pendingCount > 0 ? ` (${pendingCount} pending)` : "";

  const config = {
    synced: {
      label: "Synced",
      classes: "bg-success-soft text-success border-success-line",
      icon: <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />,
    },
    syncing: {
      label: `Syncing${pendingSuffix}`,
      classes: "bg-warning-soft text-warning border-warning-line",
      icon: (
        <RefreshCw
          className="w-3.5 h-3.5 shrink-0 animate-spin motion-reduce:animate-none"
          strokeWidth={1.5}
          aria-hidden="true"
        />
      ),
    },
    offline: {
      label: `Offline${pendingSuffix}`,
      classes: "bg-surface-muted text-ink-muted border-line-strong",
      icon: <WifiOff className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />,
    },
  }[state];

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap tabular-nums ${config.classes}`}
    >
      {config.icon}
      <span>{config.label}</span>
    </span>
  );
}
