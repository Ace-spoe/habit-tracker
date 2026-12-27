import { useAiStatus, useSuggestSizing } from "../../hooks/useAi";

export default function HabitSizingHint({ name, schedule, onApplyMinVersion }) {
  const { data: aiStatus } = useAiStatus();
  const suggestSizing = useSuggestSizing();

  const trimmedName = typeof name === "string" ? name.trim() : "";
  if (!aiStatus?.enabled || trimmedName.length < 2) {
    return null;
  }

  function handleRequestSuggestion() {
    suggestSizing.mutate({
      name: trimmedName,
      schedule,
    });
  }

  const suggestion = suggestSizing.data;

  return (
    <div className="rounded-xl border border-line bg-surface-elevated p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-ink-muted">
          Optional: shrink this habit so it is easier to start
        </p>
        <button
          type="button"
          onClick={handleRequestSuggestion}
          disabled={suggestSizing.isPending}
          className="hf-control inline-flex min-h-[40px] items-center justify-center rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted disabled:opacity-50 cursor-pointer"
        >
          {suggestSizing.isPending ? "Thinking…" : "Suggest 2-min version"}
        </button>
      </div>

      {suggestion && (
        <div className="mt-2.5 space-y-2 rounded-lg border border-accent-line bg-accent-soft p-3 text-xs text-ink">
          {suggestion.minVersionSuggestion && (
            <p>
              <span className="font-semibold">2-min version:</span>{" "}
              {suggestion.minVersionSuggestion}
            </p>
          )}
          {suggestion.routineAnchorSuggestion && (
            <p>
              <span className="font-semibold">Routine anchor:</span>{" "}
              {suggestion.routineAnchorSuggestion}
            </p>
          )}
          {suggestion.minVersionSuggestion && typeof onApplyMinVersion === "function" && (
            <button
              type="button"
              onClick={() => onApplyMinVersion(suggestion.minVersionSuggestion)}
              className="hf-control inline-flex min-h-[40px] items-center justify-center rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-ink hover:bg-accent-hover cursor-pointer"
            >
              Use this minimum version
            </button>
          )}
        </div>
      )}
    </div>
  );
}
