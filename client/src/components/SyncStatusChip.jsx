import { useEffect, useState } from "react";
import { useIsMutating, useMutationState } from "@tanstack/react-query";

function SyncedIcon() {
  return (
    <svg className="w-3.5 h-3.5 shrink-0" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

function SyncingIcon() {
  return (
    <svg className="w-3.5 h-3.5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  );
}

function OfflineIcon() {
  return (
    <svg className="w-3.5 h-3.5 shrink-0" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18M8.111 8.111A8.963 8.963 0 003 12m18 0a8.966 8.966 0 00-2.636-6.364M15.536 8.464a5 5 0 010 7.072m-7.072 0a5 5 0 01-.585-6.38" />
    </svg>
  );
}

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
  const activeCount = pendingStates.filter((isPaused) => !isPaused).length + (mutatingCount > 0 && pendingStates.length === 0 ? mutatingCount : 0);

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
      icon: <SyncedIcon />,
    },
    syncing: {
      label: `Syncing${pendingSuffix}`,
      classes: "bg-warning-soft text-warning border-warning-line",
      icon: <SyncingIcon />,
    },
    offline: {
      label: `Offline${pendingSuffix}`,
      classes: "bg-surface-muted text-ink-muted border-line-strong",
      icon: <OfflineIcon />,
    },
  }[state];

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium whitespace-nowrap ${config.classes}`}
    >
      {config.icon}
      <span>{config.label}</span>
    </span>
  );
}
