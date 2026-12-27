import { useEffect, useState } from "react";

import { X } from "lucide-react";

const DISMISSED_KEY = "habitflow-pwa-install-dismissed";
const INSTALLED_KEY = "habitflow-pwa-installed";

function isStandaloneMode() {
  if (typeof window === "undefined") return false;
  return (
    window.navigator?.standalone === true ||
    Boolean(window.matchMedia?.("(display-mode: standalone)")?.matches)
  );
}

function readFlag(key) {
  try {
    return window.localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
}

function writeFlag(key) {
  try {
    window.localStorage.setItem(key, "true");
  } catch {
    // Ignore storage errors
  }
}

const InstallPrompt = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [suppressed, setSuppressed] = useState(
    () => isStandaloneMode() || readFlag(DISMISSED_KEY) || readFlag(INSTALLED_KEY)
  );

  useEffect(() => {
    if (isStandaloneMode() || readFlag(DISMISSED_KEY) || readFlag(INSTALLED_KEY)) {
      return undefined;
    }

    const handleBeforeInstallPrompt = (event) => {
      if (isStandaloneMode() || readFlag(DISMISSED_KEY) || readFlag(INSTALLED_KEY)) {
        return;
      }
      event.preventDefault();
      setDeferredPrompt(event);
    };

    const handleAppInstalled = () => {
      writeFlag(INSTALLED_KEY);
      setDeferredPrompt(null);
      setSuppressed(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (!deferredPrompt || suppressed) {
    return null;
  }

  const handleDismiss = () => {
    writeFlag(DISMISSED_KEY);
    setDeferredPrompt(null);
    setSuppressed(true);
  };

  const handleInstall = async () => {
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === "accepted") {
        writeFlag(INSTALLED_KEY);
        setSuppressed(true);
      } else if (choice?.outcome === "dismissed") {
        writeFlag(DISMISSED_KEY);
        setSuppressed(true);
      }
    } finally {
      setDeferredPrompt(null);
    }
  };

  return (
    <aside
      aria-label="Install HabitFlow"
      className="fixed top-[calc(env(safe-area-inset-top)+4.5rem)] left-3 right-3 lg:top-auto lg:bottom-6 lg:left-auto lg:right-6 lg:max-w-sm z-40 rounded-xl bg-surface border border-line p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-ink">
            Install HabitFlow
          </p>
          <p className="text-xs text-ink-muted mt-0.5">
            Add HabitFlow to your home screen for quick check-ins and offline access.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install prompt"
          className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 inline-flex items-center justify-center rounded-xl text-ink-subtle hover:text-ink hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none cursor-pointer"
        >
          <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={handleDismiss}
          className="min-h-[44px] px-3 rounded-xl text-sm font-medium text-ink-muted hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none cursor-pointer"
        >
          Not now
        </button>
        <button
          type="button"
          onClick={handleInstall}
          className="min-h-[44px] px-4 rounded-xl bg-accent text-sm font-semibold text-accent-ink hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none cursor-pointer"
        >
          Install
        </button>
      </div>
    </aside>
  );
};

export default InstallPrompt;
