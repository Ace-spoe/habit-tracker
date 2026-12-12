import { useId, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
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
          className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium"
        >
          {serverError}
        </div>
      )}

      <div className="bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-100 text-xs text-slate-600 flex items-center justify-between gap-2">
        <span className="font-semibold text-slate-800 truncate">{habitName}</span>
        <span className="font-medium text-slate-500 shrink-0">
          {formatDateKeyLabel(dateKey)}
        </span>
      </div>

      {canSkip && (
        <fieldset className="space-y-1.5">
          <legend className="text-xs font-semibold text-slate-700">Status</legend>
          <div className="grid grid-cols-2 gap-2">
            <label
              className={`flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                status === "done"
                  ? "bg-teal-50 border-teal-500 text-teal-900"
                  : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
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
              className={`flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                status === "skipped"
                  ? "bg-amber-50 border-amber-500 text-amber-900"
                  : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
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
            className="block text-xs font-semibold text-slate-700"
          >
            Note
          </label>
          <span
            className={`text-[11px] font-medium ${
              remaining < 0 ? "text-rose-600" : "text-slate-400"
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
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors resize-y"
        />
        {error && (
          <p
            id={noteErrorId}
            role="alert"
            className="mt-1.5 text-xs font-medium text-rose-600"
          >
            {error}
          </p>
        )}
      </div>

      <div className="pt-1 flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="w-1/2 min-h-[44px] py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-1/2 min-h-[44px] py-2.5 px-4 bg-teal-400 hover:bg-teal-500 disabled:opacity-60 text-slate-950 font-bold text-xs rounded-xl transition-colors shadow-md shadow-teal-400/20 cursor-pointer"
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
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/40 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-teal-100/80 max-h-[90vh] overflow-y-auto focus:outline-none">
          <div className="flex justify-between items-center mb-3">
            <Dialog.Title className="text-lg font-extrabold text-slate-900">
              Check-in Note
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close dialog"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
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
            </Dialog.Close>
          </div>

          <Dialog.Description className="text-xs text-slate-500 mb-4">
            Attach or edit a note for this check-in.
          </Dialog.Description>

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
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
