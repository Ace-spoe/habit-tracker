import { useId, useState } from "react";
import { useRestartSmaller } from "../../hooks/useRetention";

function ComebackHabitRow({ habit, onRestartSuccess }) {
  const [customMinVersion, setCustomMinVersion] = useState("");
  const inputId = useId();
  const restartSmaller = useRestartSmaller();

  const hasMinVersion =
    typeof habit.minVersion === "string" && habit.minVersion.trim().length > 0;
  const daysMissed = habit.retention?.daysMissed;
  const isPending = restartSmaller.isPending;

  async function handleRestartSmaller() {
    const payload = {
      habitId: habit._id,
      dismissOnly: false,
    };

    if (hasMinVersion) {
      payload.minVersion = habit.minVersion.trim();
    } else if (customMinVersion.trim()) {
      payload.minVersion = customMinVersion.trim();
    }

    const result = await restartSmaller.mutateAsync(payload);
    onRestartSuccess?.(result, payload);
  }

  async function handleKeepCurrentPlan() {
    const payload = {
      habitId: habit._id,
      dismissOnly: true,
    };
    const result = await restartSmaller.mutateAsync(payload);
    onRestartSuccess?.(result, payload);
  }

  return (
    <li className="rounded-xl bg-surface border border-line p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-ink">{habit.name}</h3>
          {typeof daysMissed === "number" && daysMissed > 0 && (
            <p className="text-xs text-ink-subtle mt-0.5">
              Away for {daysMissed} scheduled {daysMissed === 1 ? "day" : "days"}
            </p>
          )}
        </div>

        {hasMinVersion && (
          <span className="inline-flex items-center self-start sm:self-auto px-2.5 py-1 rounded-lg bg-accent-soft border border-accent-line text-accent-text text-xs font-semibold">
            Smaller version: {habit.minVersion}
          </span>
        )}
      </div>

      {!hasMinVersion && (
        <div>
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-ink-muted mb-1"
          >
            Smaller version for {habit.name} (optional)
          </label>
          <input
            id={inputId}
            type="text"
            value={customMinVersion}
            onChange={(e) => setCustomMinVersion(e.target.value)}
            placeholder="e.g. 2 minutes or 1 page"
            maxLength={120}
            disabled={isPending}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-line text-sm text-ink bg-surface-muted/60 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring disabled:opacity-50"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={handleRestartSmaller}
          disabled={isPending}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-accent-ink font-bold text-xs transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring motion-reduce:transition-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {isPending ? "Updating..." : "Restart smaller"}
        </button>

        <button
          type="button"
          onClick={handleKeepCurrentPlan}
          disabled={isPending}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-surface-muted hover:bg-surface-muted/80 text-ink border border-line font-semibold text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring motion-reduce:transition-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          Keep current plan
        </button>
      </div>
    </li>
  );
}

export default function ComebackBanner({ habits = [], onRestartSuccess }) {
  const comebackHabits = Array.isArray(habits)
    ? habits.filter((habit) => !habit?.archived && habit?.retention?.needsComeback === true)
    : [];

  if (comebackHabits.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Welcome back"
      className="rounded-2xl bg-accent-soft/70 border border-accent-line p-5 sm:p-6 shadow-sm space-y-4"
    >
      <div>
        <h2 className="text-base font-bold text-ink">
          Welcome back — ready to restart smaller?
        </h2>
        <p className="text-xs text-ink-subtle mt-1">
          No pressure — picking up a smaller version keeps the routine alive.
        </p>
      </div>

      <ul className="space-y-3">
        {comebackHabits.map((habit) => (
          <ComebackHabitRow
            key={habit._id}
            habit={habit}
            onRestartSuccess={onRestartSuccess}
          />
        ))}
      </ul>
    </section>
  );
}
