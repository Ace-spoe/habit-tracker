import { useEffect, useId, useRef, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "../../components/ui/Dialog";
import { formatDateKeyLabel } from "../../lib/dateKey";

const MAX_NOTE_LENGTH = 500;

function NoteDialogBody({
  habitName,
  dateKey,
  initialStatus,
  initialNote,
  canSkip,
  onSubmit,
  onCancel,
  isSubmitting,
  serverError,
}) {
  const [status, setStatus] = useState(
    initialStatus === "skipped" && canSkip ? "skipped" : "done"
  );
  const [note, setNote] = useState(initialNote || "");
  const [error, setError] = useState("");

  const noteInputId = useId();
  const noteErrorId = useId();

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = note.trim();
    if (trimmed.length > MAX_NOTE_LENGTH) {
      setError(`Note must be ${MAX_NOTE_LENGTH} characters or less`);
      return;
    }
    setError("");
    await onSubmit({
      status,
      note: trimmed,
    });
  }

  const remaining = MAX_NOTE_LENGTH - note.length;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {serverError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-danger-soft border border-danger-line text-danger text-xs font-medium"
        >
          {serverError}
        </div>
      )}

      <div className="bg-surface-muted/70 rounded-xl px-3.5 py-2.5 border border-line text-xs text-ink-muted flex items-center justify-between gap-2">
        <span className="font-semibold text-ink truncate">{habitName}</span>
        <span className="font-medium text-ink-subtle shrink-0">
          {formatDateKeyLabel(dateKey)}
        </span>
      </div>

      {canSkip && (
        <fieldset className="space-y-1.5">
          <legend className="text-xs font-semibold text-ink-muted">Status</legend>
          <div className="grid grid-cols-2 gap-2">
            <label
              className={`flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-focus-ring focus-within:ring-offset-1 ${
                status === "done"
                  ? "bg-accent-soft border-accent-line text-accent-text"
                  : "bg-surface-muted/70 border-line text-ink-muted hover:bg-surface-muted"
              }`}
            >
              <input
                type="radio"
                name="completionStatus"
                value="done"
                checked={status === "done"}
                onChange={() => setStatus("done")}
                className="accent-teal-600"
              />
              <span>Done</span>
            </label>

            <label
              className={`flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-focus-ring focus-within:ring-offset-1 ${
                status === "skipped"
                  ? "bg-warning-soft border-warning-line text-warning"
                  : "bg-surface-muted/70 border-line text-ink-muted hover:bg-surface-muted"
              }`}
            >
              <input
                type="radio"
                name="completionStatus"
                value="skipped"
                checked={status === "skipped"}
                onChange={() => setStatus("skipped")}
                className="accent-amber-600"
              />
              <span>Skipped</span>
            </label>
          </div>
        </fieldset>
      )}

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label
            htmlFor={noteInputId}
            className="block text-xs font-semibold text-ink-muted"
          >
            Note
          </label>
          <span
            className={`text-[11px] font-medium ${
              remaining < 0 ? "text-danger" : "text-ink-subtle"
            }`}
          >
            {note.length}/{MAX_NOTE_LENGTH}
          </span>
        </div>
        <textarea
          id={noteInputId}
          rows={3}
          placeholder="How did it go? (optional)"
          value={note}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? noteErrorId : undefined}
          onChange={(e) => {
            setNote(e.target.value);
            if (error) setError("");
          }}
          className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink placeholder:text-ink-subtle bg-surface-muted/60 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-transparent transition-colors resize-y"
        />
        {error && (
          <p
            id={noteErrorId}
            role="alert"
            className="mt-1.5 text-xs font-medium text-danger"
          >
            {error}
          </p>
        )}
      </div>

      <div className="pt-1 flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="w-1/2 min-h-[44px] py-2.5 px-4 bg-surface-muted hover:bg-surface-muted/80 text-ink font-bold text-xs rounded-xl transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-1/2 min-h-[44px] py-2.5 px-4 bg-accent hover:bg-accent-hover disabled:opacity-60 text-accent-ink font-bold text-xs rounded-xl transition-colors shadow-md shadow-teal-500/20 cursor-pointer"
        >
          {isSubmitting ? "Saving..." : "Save Note"}
        </button>
      </div>
    </form>
  );
}

export default function NoteDialog({
  open,
  onOpenChange,
  habitName = "",
  dateKey = "",
  initialStatus = "done",
  initialNote = "",
  canSkip = false,
  onSubmit,
  isSubmitting = false,
  serverError = "",
}) {
  const previousFocusRef = useRef(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!open && wasOpenRef.current) {
      const target = previousFocusRef.current;
      previousFocusRef.current = null;
      if (target && target.isConnected) {
        setTimeout(() => {
          if (target.isConnected) {
            target.focus();
          }
        }, 20);
      }
    }
    wasOpenRef.current = open;
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="z-[60] p-6 sm:p-7"
        onOpenAutoFocus={() => {
          if (
            document.activeElement instanceof HTMLElement &&
            document.activeElement !== document.body
          ) {
            previousFocusRef.current = document.activeElement;
          }
        }}
        onCloseAutoFocus={(e) => {
          if (previousFocusRef.current && previousFocusRef.current.isConnected) {
            e.preventDefault();
          }
        }}
      >
        <div className="flex justify-between items-center mb-3">
          <DialogTitle>Check-in Note</DialogTitle>
          <DialogClose asChild>
            <button
              type="button"
              aria-label="Close dialog"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-ink-subtle hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer"
            >
              <svg
                className="w-5 h-5"
                aria-hidden="true"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </DialogClose>
        </div>

        <DialogDescription className="mb-4">
          Attach or edit a note for this check-in.
        </DialogDescription>

        {open && (
          <NoteDialogBody
            key={`${dateKey}-${initialStatus}-${initialNote}`}
            habitName={habitName}
            dateKey={dateKey}
            initialStatus={initialStatus}
            initialNote={initialNote}
            canSkip={canSkip}
            onSubmit={onSubmit}
            onCancel={() => onOpenChange(false)}
            isSubmitting={isSubmitting}
            serverError={serverError}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
