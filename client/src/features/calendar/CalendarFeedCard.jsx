import { useId, useState } from "react";
import { Calendar } from "lucide-react";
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
      className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-surface-elevated border border-border-subtle text-ink-muted flex items-center justify-center shrink-0">
          <Calendar className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
        </div>
        <div>
          <h2 id={headingId} className="text-base font-medium text-ink">
            Calendar feed (ICS)
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Subscribe to your active habits in Google Calendar, Apple Calendar, or Outlook using a private read-only link.
          </p>
        </div>
      </div>

      {fullFeedUrl ? (
        <div className="space-y-3 max-w-xl">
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
                className="min-h-[40px] w-full flex-1 rounded-lg border border-line bg-surface-elevated px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-focus-ring"
              />
              <button
                type="button"
                onClick={handleCopy}
                disabled={isBusy}
                className="hf-control inline-flex min-h-[40px] items-center justify-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50 cursor-pointer shrink-0"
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
              className="hf-control inline-flex min-h-[40px] items-center justify-center rounded-lg border border-line bg-surface-elevated px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted disabled:opacity-50 cursor-pointer"
            >
              {rotateMutation.isPending ? "Rotating…" : "Rotate link"}
            </button>
            <button
              type="button"
              onClick={handleRevoke}
              disabled={isBusy}
              className="hf-control inline-flex min-h-[40px] items-center justify-center rounded-lg border border-danger-line bg-danger-soft px-4 py-2 text-sm font-medium text-danger hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {revokeMutation.isPending ? "Revoking…" : "Revoke link"}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleGenerateOrRotate}
            disabled={isBusy}
            className="hf-control inline-flex min-h-[40px] items-center justify-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
          >
            {rotateMutation.isPending ? "Generating…" : "Generate calendar link"}
          </button>
        </div>
      )}

      {statusMessage && (
        <p role="status" aria-live="polite" className="text-xs text-ink-muted">
          {statusMessage}
        </p>
      )}
    </section>
  );
}
