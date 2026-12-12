import { useState } from "react";
import {
  getNotificationPermission,
  isPushSupported,
  subscribeToPush,
} from "../../lib/pushClient";

export default function PushPermissionPrompt({ open, onDismiss, onSubscribed }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!open || !isPushSupported()) {
    return null;
  }

  const permission = getNotificationPermission();
  if (permission === "granted" || permission === "denied") {
    return null;
  }

  async function handleEnable() {
    setError("");
    setSubmitting(true);
    try {
      const result = await subscribeToPush();
      if (result.subscribed) {
        onSubscribed?.(result);
        onDismiss?.();
      } else {
        setError(
          "No problem — notifications were not enabled. You can turn them on anytime in Profile."
        );
      }
    } catch (err) {
      setError(err?.message || "Could not enable reminders right now.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <aside
      aria-label="Reminder notifications opt-in"
      className="bg-white rounded-2xl p-5 border border-teal-200/80 shadow-lg shadow-teal-900/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="space-y-1">
        <h2 className="text-sm font-extrabold text-slate-900">
          Want a gentle reminder?
        </h2>
        <p className="text-xs text-slate-600 max-w-2xl">
          We can send a quiet nudge at the times you choose, with quick Done and Skip buttons.
          No streak guilt — you can pause or turn off reminders anytime in Profile.
        </p>
        {error && (
          <p role="alert" className="text-xs font-medium text-rose-600 pt-1">
            {error}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onDismiss?.()}
          disabled={submitting}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 motion-reduce:transition-none cursor-pointer disabled:opacity-50"
        >
          Not now
        </button>
        <button
          type="button"
          onClick={handleEnable}
          disabled={submitting}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-400 hover:bg-teal-500 text-slate-950 font-bold text-xs transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 motion-reduce:transition-none cursor-pointer disabled:opacity-50"
        >
          {submitting ? "Enabling..." : "Enable reminders"}
        </button>
      </div>
    </aside>
  );
}
