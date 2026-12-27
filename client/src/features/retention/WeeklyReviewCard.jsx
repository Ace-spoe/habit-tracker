import { useEffect, useId, useRef } from "react";
import { useWeeklyReview } from "../../hooks/useCalendarFeed";
import { useAiStatus, useWeeklyNarrative } from "../../hooks/useAi";

function getRateBadge(rate) {
  if (rate >= 80) {
    return {
      label: "Strong week",
      symbol: "✓",
      className: "border-success-line bg-success-soft text-success",
    };
  }
  if (rate >= 50) {
    return {
      label: "Steady pace",
      symbol: "•",
      className: "border-accent-line bg-accent-soft text-accent-text",
    };
  }
  return {
    label: "Building up",
    symbol: "○",
    className: "border-line bg-surface-elevated text-ink-muted",
  };
}

export default function WeeklyReviewCard() {
  const headingId = useId();
  const { data: review, isLoading, isError } = useWeeklyReview();
  const { data: aiStatus } = useAiStatus();
  const {
    mutate: generateNarrative,
    data: narrativeData,
    isPending: isNarrativePending,
    isError: isNarrativeError,
  } = useWeeklyNarrative();

  const requestedNarrativeRef = useRef(false);
  const aiEnabled = Boolean(aiStatus?.enabled);

  useEffect(() => {
    if (aiEnabled && review && !requestedNarrativeRef.current) {
      requestedNarrativeRef.current = true;
      generateNarrative();
    }
  }, [aiEnabled, review, generateNarrative]);

  if (isLoading) {
    return (
      <section
        aria-labelledby={headingId}
        className="rounded-2xl border border-line bg-surface p-5"
      >
        <h2 id={headingId} className="text-sm font-medium text-ink">
          Weekly review
        </h2>
        <p className="mt-2 text-xs text-ink-muted">Loading your 7-day review…</p>
      </section>
    );
  }

  if (isError || !review) {
    return (
      <section
        aria-labelledby={headingId}
        className="rounded-2xl border border-line bg-surface p-5"
      >
        <h2 id={headingId} className="text-sm font-medium text-ink">
          Weekly review
        </h2>
        <p className="mt-2 text-xs text-ink-muted">
          Weekly review stats are temporarily unavailable.
        </p>
      </section>
    );
  }

  const rate = Number(review.completionRate ?? 0);
  const completedCount = Number(review.completedCount ?? 0);
  const scheduledCount = Number(review.scheduledCount ?? 0);
  const longestStreak = Number(review.longestStreak ?? 0);
  const badge = getRateBadge(rate);

  const showAiNarrative =
    aiEnabled &&
    !isNarrativeError &&
    narrativeData &&
    !narrativeData.fallback &&
    typeof narrativeData.narrative === "string" &&
    narrativeData.narrative.trim() !== "";

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-2xl border border-line bg-surface p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={headingId} className="text-sm font-medium text-ink">
            Weekly review
          </h2>
          <p className="mt-0.5 text-xs text-ink-subtle tabular-nums">
            {review.startDateKey && review.endDateKey
              ? `Last 7 days · ${review.startDateKey} to ${review.endDateKey}`
              : "Last 7 days"}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${badge.className}`}
        >
          <span aria-hidden="true">{badge.symbol}</span>
          <span>{badge.label}</span>
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border-subtle bg-surface-elevated p-4">
          <p className="text-xs font-medium text-ink-muted">Completion rate</p>
          <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">{rate}%</p>
          <p className="mt-0.5 text-xs text-ink-subtle tabular-nums">
            {completedCount} of {scheduledCount} scheduled
          </p>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface-elevated p-4">
          <p className="text-xs font-medium text-ink-muted">Best day</p>
          {review.bestDay ? (
            <>
              <p className="mt-1 text-2xl font-semibold text-ink">{review.bestDay.label}</p>
              <p className="mt-0.5 text-xs text-ink-subtle tabular-nums">
                {review.bestDay.completed} completed ({review.bestDay.rate}%)
              </p>
            </>
          ) : (
            <>
              <p className="mt-1 text-lg font-medium text-ink">—</p>
              <p className="mt-0.5 text-xs text-ink-subtle">No check-ins yet</p>
            </>
          )}
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface-elevated p-4">
          <p className="text-xs font-medium text-ink-muted">Longest streak</p>
          <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">
            {longestStreak} {longestStreak === 1 ? "day" : "days"}
          </p>
          <p className="mt-0.5 text-xs text-ink-subtle">Across active habits</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-border-subtle bg-surface-elevated p-4">
          <p className="text-xs font-medium text-accent-text">Win</p>
          <p className="mt-1 text-sm text-ink">{review.win}</p>
        </div>
        <div className="rounded-xl border border-border-subtle bg-surface-elevated p-4">
          <p className="text-xs font-medium text-ink-muted">Suggestion</p>
          <p className="mt-1 text-sm text-ink">{review.suggestion}</p>
        </div>
      </div>

      {aiEnabled && isNarrativePending && (
        <p className="text-xs text-ink-muted">Generating weekly summary…</p>
      )}

      {showAiNarrative && (
        <div className="rounded-xl border border-accent-line bg-accent-soft p-4">
          <p className="text-xs font-medium text-accent-text">Weekly summary</p>
          <p className="mt-1 text-sm text-ink">{narrativeData.narrative}</p>
        </div>
      )}
    </section>
  );
}
