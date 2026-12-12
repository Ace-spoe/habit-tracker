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
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-sm z-40 rounded-2xl border border-slate-200 bg-white p-4 shadow-lg shadow-slate-900/10"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            Add to Home Screen
          </p>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Tap the <span className="font-semibold text-slate-800">Share</span> button in Safari, then choose{" "}
            <span className="font-semibold text-slate-800">Add to Home Screen</span> to install HabitFlow.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss iOS install guide"
          className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 motion-reduce:transition-none"
        >
          <span aria-hidden="true" className="text-lg leading-none">&times;</span>
        </button>
      </div>
      <div className="mt-3 flex justify-end">
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="min-h-[44px] px-4 rounded-xl bg-slate-100 text-sm font-medium text-slate-800 hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 motion-reduce:transition-none"
        >
          Got it
        </button>
      </div>
    </aside>
  );
};

export default IosInstallGuide;
