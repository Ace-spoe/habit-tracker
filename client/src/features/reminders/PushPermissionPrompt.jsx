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
      className="bg-surface rounded-2xl p-5 border border-accent-line shadow-lg shadow-teal-900/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="space-y-1">
        <h2 className="text-sm font-extrabold text-ink">
          Want a gentle reminder?
        </h2>
        <p className="text-xs text-ink-muted max-w-2xl">
          We can send a quiet nudge at the times you choose, with quick Done and Skip buttons.
          No streak guilt — you can pause or turn off reminders anytime in Profile.
        </p>
        {error && (
          <p role="alert" className="text-xs font-medium text-danger pt-1">
            {error}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onDismiss?.()}
          disabled={submitting}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-line bg-surface hover:bg-surface-muted text-ink-muted font-semibold text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none cursor-pointer disabled:opacity-50"
        >
          Not now
        </button>
        <button
          type="button"
          onClick={handleEnable}
          disabled={submitting}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-ink font-bold text-xs transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none cursor-pointer disabled:opacity-50"
        >
          {submitting ? "Enabling..." : "Enable reminders"}
        </button>
      </div>
    </aside>
  );
}
