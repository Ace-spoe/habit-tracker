import { useState } from "react";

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
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || !isIosSafariNotStandalone()) {
    return null;
  }

  return (
    <aside
      aria-label="Add HabitFlow to Home Screen"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-sm z-40 rounded-2xl border border-line bg-surface p-4 shadow-lg shadow-slate-900/10"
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
          onClick={() => setDismissed(true)}
          aria-label="Dismiss iOS install guide"
          className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 inline-flex items-center justify-center rounded-xl text-ink-subtle hover:text-ink hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none cursor-pointer"
        >
          <span aria-hidden="true" className="text-lg leading-none">&times;</span>
        </button>
      </div>
      <div className="mt-3 flex justify-end">
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="min-h-[44px] px-4 rounded-xl bg-surface-muted text-sm font-medium text-ink hover:bg-surface-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none cursor-pointer"
        >
          Got it
        </button>
      </div>
    </aside>
  );
};

export default IosInstallGuide;
