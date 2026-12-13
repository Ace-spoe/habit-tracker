import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useOverviewStats } from "../hooks/useHabits";
import { formatScheduleLabel } from "../features/habits/scheduleUtils";
import { SkeletonCard } from "../components/ui/Skeleton";
import EmptyState from "../components/ui/EmptyState";
import WeeklyReviewCard from "../features/retention/WeeklyReviewCard";

const RANGES = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
];

export default function Overview() {
  const [range, setRange] = useState(30);
  const { data, isLoading, error } = useOverviewStats(range);
  const navigate = useNavigate();

  const habits = data?.habits || [];
  const weekdays = data?.weekdays || [];

  return (
    <main className="min-h-screen w-full bg-canvas py-8 px-4 sm:px-8 font-sans text-ink">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header & Range Switcher */}
        <section className="bg-surface rounded-3xl p-6 shadow-xl shadow-teal-900/5 border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
              Overview
            </h1>
            <p className="text-xs sm:text-sm text-ink-subtle mt-0.5">
              Consistency, per-habit adherence, and your strongest weekday
              {data?.timeZone ? ` (${data.timeZone})` : ""}
            </p>
          </div>

          <div
            role="group"
            aria-label="Date range"
            className="inline-flex items-center gap-1.5 bg-surface-muted p-1 rounded-2xl self-start sm:self-auto"
          >
            {RANGES.map((opt) => {
              const active = range === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRange(opt.value)}
                  className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? "bg-accent text-accent-ink shadow-sm"
                      : "text-ink-muted hover:text-ink hover:bg-surface/80"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-danger-soft border border-danger-line text-danger text-xs font-medium text-center"
          >
            {error.message || "Failed to load overview stats"}
          </div>
        )}

        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5" role="status" aria-label="Calculating your overview">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        )}

        {!isLoading && !error && data && (
          <>
            <WeeklyReviewCard />

            {/* Summary Cards */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="bg-surface rounded-3xl p-6 border border-line shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-subtle">
                  Completion Rate
                </p>
                <p className="text-4xl font-black text-ink mt-2">
                  {data.overallRate}%
                </p>
                <p className="text-xs text-ink-subtle mt-1">
                  {data.totalCompleted} of {data.totalScheduled} scheduled check-ins
                </p>
              </div>

              <div className="bg-surface rounded-3xl p-6 border border-line shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-subtle">
                  Best Weekday
                </p>
                {data.bestWeekday ? (
                  <>
                    <p className="text-3xl font-black text-accent-text mt-2">
                      {data.bestWeekday.label}
                    </p>
                    <p className="text-xs text-ink-subtle mt-1">
                      {data.bestWeekday.rate}% completion ({data.bestWeekday.completed}/
                      {data.bestWeekday.scheduled})
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-2xl font-extrabold text-ink-muted mt-2">
                      No check-ins yet
                    </p>
                    <p className="text-xs text-ink-subtle mt-1">
                      Complete a habit to see your strongest day
                    </p>
                  </>
                )}
              </div>

              <div className="bg-surface rounded-3xl p-6 border border-line shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-subtle">
                  Active Habits
                </p>
                <p className="text-4xl font-black text-ink mt-2">
                  {habits.length}
                </p>
                <p className="text-xs text-ink-subtle mt-1">
                  Window: {data.startDate} to {data.endDate}
                </p>
              </div>
            </section>

            {/* Weekday Breakdown */}
            {weekdays.length > 0 && (
              <section
                aria-labelledby="weekday-breakdown-heading"
                className="bg-surface rounded-3xl p-6 border border-line shadow-sm space-y-4"
              >
                <h2
                  id="weekday-breakdown-heading"
                  className="text-sm font-extrabold uppercase tracking-wider text-ink-muted"
                >
                  Consistency by Weekday
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-7 gap-3">
                  {weekdays.map((wd) => {
                    const isBest = data.bestWeekday?.weekday === wd.weekday;
                    return (
                      <div
                        key={wd.weekday}
                        className={`p-3 rounded-2xl border text-center ${
                          isBest
                            ? "bg-accent-soft border-accent-line"
                            : "bg-surface-muted/60 border-line"
                        }`}
                      >
                        <p className="text-xs font-bold text-ink-muted">{wd.shortLabel}</p>
                        <p className="text-lg font-black text-ink mt-1">{wd.rate}%</p>
                        <p className="text-[11px] text-ink-subtle">
                          {wd.completed}/{wd.scheduled}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Per-Habit Adherence */}
            <section
              aria-labelledby="habit-adherence-heading"
              className="bg-surface rounded-3xl p-6 border border-line shadow-sm space-y-4"
            >
              <h2
                id="habit-adherence-heading"
                className="text-sm font-extrabold uppercase tracking-wider text-ink-muted"
              >
                Per-Habit Adherence
              </h2>

              {habits.length === 0 ? (
                <EmptyState
                  title="No habits to analyze yet"
                  description="Create your first habit on the Today dashboard to start tracking adherence."
                  actionLabel="Go to Dashboard"
                  onAction={() => navigate("/dashboard")}
                  className="border-0 shadow-none"
                />
              ) : (
                <ul className="space-y-3">
                  {habits.map((habit) => (
                    <li
                      key={habit.habitId}
                      className="p-4 rounded-2xl border border-line bg-surface-muted/50 space-y-2"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-ink">
                              {habit.name}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold text-accent-text bg-accent-soft border border-accent-line">
                              {formatScheduleLabel(habit.schedule)}
                            </span>
                          </div>
                          {habit.minVersion && (
                            <p className="text-xs text-ink-subtle mt-0.5">
                              Min: {habit.minVersion}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-xs font-semibold text-ink-muted">
                          <span>
                            {habit.completedCount}/{habit.scheduledCount} done
                          </span>
                          {habit.skippedCount > 0 && (
                            <span className="text-warning bg-warning-soft px-2 py-0.5 rounded-full border border-warning-line">
                              {habit.skippedCount} skipped
                            </span>
                          )}
                          <span className="text-sm font-black text-ink">
                            {habit.adherenceRate}%
                          </span>
                        </div>
                      </div>

                      <div
                        role="progressbar"
                        aria-label={`${habit.name} adherence`}
                        aria-valuenow={habit.adherenceRate}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="w-full h-2.5 bg-surface-muted rounded-full overflow-hidden"
                      >
                        <div
                          className="h-full bg-accent rounded-full transition-all"
                          style={{ width: `${habit.adherenceRate}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
