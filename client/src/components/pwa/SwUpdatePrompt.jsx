import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useRegisterSW } from "virtual:pwa-register/react";

const SwUpdatePrompt = () => {
  const registrationRef = useRef(null);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      registrationRef.current = registration || null;
      if (registration && navigator.onLine) {
        registration.update().catch(() => {});
      }
    },
  });

  useEffect(() => {
    const checkForUpdate = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) {
        return;
      }
      registrationRef.current?.update?.().catch(() => {});
    };

    document.addEventListener("visibilitychange", checkForUpdate);
    window.addEventListener("online", checkForUpdate);
    return () => {
      document.removeEventListener("visibilitychange", checkForUpdate);
      window.removeEventListener("online", checkForUpdate);
    };
  }, []);

  if (!needRefresh) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-[calc(env(safe-area-inset-top)+4.5rem)] left-3 right-3 lg:top-auto lg:bottom-6 lg:left-auto lg:right-6 lg:max-w-sm z-50 rounded-xl bg-surface border border-accent-line p-4"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-ink">
              New version available
            </p>
            <p className="text-xs text-ink-muted mt-0.5">
              Reload to get the latest updates and fixes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setNeedRefresh(false)}
            aria-label="Dismiss update notification"
            className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 inline-flex items-center justify-center rounded-xl text-ink-subtle hover:text-ink hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setNeedRefresh(false)}
            className="min-h-[44px] px-3 rounded-xl text-sm font-medium text-ink-muted hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none cursor-pointer"
          >
            Later
          </button>
          <button
            type="button"
            onClick={() => updateServiceWorker(true)}
            className="min-h-[44px] px-4 rounded-xl bg-accent text-sm font-semibold text-accent-ink hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none cursor-pointer"
          >
            Reload
          </button>
        </div>
      </div>
    </div>
  );
};

export default SwUpdatePrompt;
