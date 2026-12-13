import { useId, useState } from "react";
import { toast } from "sonner";
import {
  useRevokeCalendarToken,
  useRotateCalendarToken,
} from "../../hooks/useCalendarFeed";

export default function CalendarFeedCard() {
  const headingId = useId();
  const inputId = useId();

  const [feedPath, setFeedPath] = useState("");
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const rotateMutation = useRotateCalendarToken();
  const revokeMutation = useRevokeCalendarToken();

  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "";
  const fullFeedUrl = feedPath ? `${origin}${feedPath}` : "";

  async function handleGenerateOrRotate() {
    setCopied(false);
    setStatusMessage("");
    try {
      const data = await rotateMutation.mutateAsync();
      const nextPath =
        data?.feedPath || (data?.token ? `/api/v1/calendar/${data.token}.ics` : "");
      setFeedPath(nextPath);
      setStatusMessage("Calendar feed link ready. Keep this URL private.");
    } catch {
      // Handled by hook toast
    }
  }

  async function handleCopy() {
    if (!fullFeedUrl) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullFeedUrl);
      }
      setCopied(true);
      setStatusMessage("Calendar feed URL copied to clipboard.");
      toast.success("Calendar feed URL copied");
    } catch {
      toast.error("Could not copy URL automatically. Please copy it manually.");
    }
  }

  async function handleRevoke() {
    setCopied(false);
    setStatusMessage("");
    try {
      await revokeMutation.mutateAsync();
      setFeedPath("");
      setStatusMessage("Calendar feed link revoked.");
      toast.success("Calendar feed link revoked");
    } catch {
      // Handled by hook toast
    }
  }

  const isBusy = rotateMutation.isPending || revokeMutation.isPending;

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-2xl border border-line bg-surface p-6 shadow-sm"
    >
      <h2 id={headingId} className="text-lg font-semibold text-ink">
        Calendar feed (ICS)
      </h2>
      <p className="mt-1 text-sm text-ink-muted">
        Subscribe to your active habits in Google Calendar, Apple Calendar, or Outlook
        using a private read-only ICS link.
      </p>

      {fullFeedUrl ? (
        <div className="mt-4 space-y-3">
          <div>
            <label htmlFor={inputId} className="block text-xs font-medium text-ink-muted">
              Private calendar subscription URL
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
              <input
                id={inputId}
                type="text"
                readOnly
                value={fullFeedUrl}
                aria-label="Calendar feed URL"
                className="min-h-[44px] w-full flex-1 rounded-xl border border-line bg-surface-muted px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-focus-ring"
              />
              <button
                type="button"
                onClick={handleCopy}
                disabled={isBusy}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-50"
              >
                {copied ? "Copied" : "Copy URL"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleGenerateOrRotate}
              disabled={isBusy}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-line-strong bg-surface-elevated px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-muted disabled:opacity-50"
            >
              {rotateMutation.isPending ? "Rotating…" : "Rotate link"}
            </button>
            <button
              type="button"
              onClick={handleRevoke}
              disabled={isBusy}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-danger-line bg-danger-soft px-4 py-2 text-sm font-medium text-danger transition-colors hover:opacity-90 disabled:opacity-50"
            >
              {revokeMutation.isPending ? "Revoking…" : "Revoke link"}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleGenerateOrRotate}
            disabled={isBusy}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-50"
          >
            {rotateMutation.isPending ? "Generating…" : "Generate calendar link"}
          </button>
          <button
            type="button"
            onClick={handleRevoke}
            disabled={isBusy}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-danger-line bg-danger-soft px-4 py-2 text-sm font-medium text-danger transition-colors hover:opacity-90 disabled:opacity-50"
          >
            {revokeMutation.isPending ? "Revoking…" : "Revoke link"}
          </button>
        </div>
      )}

      {statusMessage && (
        <p role="status" aria-live="polite" className="mt-3 text-xs text-ink-muted">
          {statusMessage}
        </p>
      )}
    </section>
  );
}
