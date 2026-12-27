import { useState } from "react";

import { X } from "lucide-react";

const DISMISSED_KEY = "habitflow-ios-install-dismissed";
const INSTALLED_KEY = "habitflow-pwa-installed";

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

function isIosSafariNotStandalone() {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }

  const ua = navigator.userAgent || "";
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isSafari = /Safari/i.test(ua);
  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);

  const isStandalone =
    window.navigator.standalone === true ||
    Boolean(window.matchMedia?.("(display-mode: standalone)")?.matches);

  return isIos && isSafari && !isOtherIosBrowser && !isStandalone;
}

const IosInstallGuide = () => {
  const [dismissed, setDismissed] = useState(
    () => readFlag(DISMISSED_KEY) || readFlag(INSTALLED_KEY)
  );

  if (dismissed || !isIosSafariNotStandalone()) {
    return null;
  }

  const handleDismiss = () => {
    writeFlag(DISMISSED_KEY);
    setDismissed(true);
  };

  return (
    <aside
      aria-label="Add HabitFlow to Home Screen"
      className="fixed top-[calc(env(safe-area-inset-top)+4.5rem)] left-3 right-3 lg:top-auto lg:bottom-6 lg:left-auto lg:right-6 lg:max-w-sm z-40 rounded-xl bg-surface border border-line p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-ink">
            Add to Home Screen
          </p>
          <p className="text-xs text-ink-muted mt-1 leading-relaxed">
            Tap the <span className="font-semibold text-ink">Share</span> button in Safari, then choose{" "}
            <span className="font-semibold text-ink">Add to Home Screen</span> to install HabitFlow.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss iOS install guide"
          className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 inline-flex items-center justify-center rounded-xl text-ink-subtle hover:text-ink hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none cursor-pointer"
        >
          <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 flex justify-end">
        <button
          type="button"
          onClick={handleDismiss}
          className="min-h-[44px] px-4 rounded-xl bg-surface-muted text-sm font-medium text-ink hover:bg-surface-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none cursor-pointer"
        >
          Got it
        </button>
      </div>
    </aside>
  );
};

export default IosInstallGuide;
