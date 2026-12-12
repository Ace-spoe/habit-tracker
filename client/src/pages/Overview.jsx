import { useState } from "react";
import { Link } from "react-router-dom";
import { useOverviewStats } from "../hooks/useHabits";
import { formatScheduleLabel } from "../features/habits/scheduleUtils";

const RANGES = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
];

export default function Overview() {
  const [range, setRange] = useState(30);
  const { data, isLoading, error } = useOverviewStats(range);

  const habits = data?.habits || [];
  const weekdays = data?.weekdays || [];

  return (
    <main className="min-h-screen w-full bg-[#f0fdfa] py-8 px-4 sm:px-8 font-sans text-slate-800">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header & Range Switcher */}
        <section className="bg-white rounded-3xl p-6 shadow-xl shadow-teal-900/5 border border-teal-100/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Overview
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Consistency, per-habit adherence, and your strongest weekday
              {data?.timeZone ? ` (${data.timeZone})` : ""}
            </p>
          </div>

          <div
            role="group"
            aria-label="Date range"
            className="inline-flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl self-start sm:self-auto"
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
                      ? "bg-teal-400 text-slate-950 shadow-sm"
                      : "text-slate-600 hover:text-slate-900 hover:bg-white/70"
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
            className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium text-center"
          >
            {error.message || "Failed to load overview stats"}
          </div>
        )}

        {isLoading && (
          <div className="flex flex-col items-center justify-center py-16 gap-3" role="status">
            <div className="w-8 h-8 border-3 border-teal-400 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs text-slate-500 font-medium">Calculating your overview...</p>
          </div>
        )}

        {!isLoading && !error && data && (
          <>
            {/* Summary Cards */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="bg-white rounded-3xl p-6 border border-teal-100/60 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Completion Rate
                </p>
                <p className="text-4xl font-black text-slate-900 mt-2">
                  {data.overallRate}%
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {data.totalCompleted} of {data.totalScheduled} scheduled check-ins
                </p>
              </div>

              <div className="bg-white rounded-3xl p-6 border border-teal-100/60 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Best Weekday
                </p>
                {data.bestWeekday ? (
                  <>
                    <p className="text-3xl font-black text-teal-700 mt-2">
                      {data.bestWeekday.label}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {data.bestWeekday.rate}% completion ({data.bestWeekday.completed}/
                      {data.bestWeekday.scheduled})
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-2xl font-extrabold text-slate-700 mt-2">
                      No check-ins yet
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Complete a habit to see your strongest day
                    </p>
                  </>
                )}
              </div>

              <div className="bg-white rounded-3xl p-6 border border-teal-100/60 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Active Habits
                </p>
                <p className="text-4xl font-black text-slate-900 mt-2">
                  {habits.length}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Window: {data.startDate} to {data.endDate}
                </p>
              </div>
            </section>

            {/* Weekday Breakdown */}
            {weekdays.length > 0 && (
              <section
                aria-labelledby="weekday-breakdown-heading"
                className="bg-white rounded-3xl p-6 border border-teal-100/60 shadow-sm space-y-4"
              >
                <h2
                  id="weekday-breakdown-heading"
                  className="text-sm font-extrabold uppercase tracking-wider text-slate-700"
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
                            ? "bg-teal-50 border-teal-300"
                            : "bg-slate-50/70 border-slate-100"
                        }`}
                      >
                        <p className="text-xs font-bold text-slate-700">{wd.shortLabel}</p>
                        <p className="text-lg font-black text-slate-900 mt-1">{wd.rate}%</p>
                        <p className="text-[11px] text-slate-500">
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
              className="bg-white rounded-3xl p-6 border border-teal-100/60 shadow-sm space-y-4"
            >
              <h2
                id="habit-adherence-heading"
                className="text-sm font-extrabold uppercase tracking-wider text-slate-700"
              >
                Per-Habit Adherence
              </h2>

              {habits.length === 0 ? (
                <div className="text-center py-8 space-y-3">
                  <p className="text-sm font-bold text-slate-800">
                    No habits to analyze yet
                  </p>
                  <p className="text-xs text-slate-500">
                    Create your first habit on the Today dashboard to start tracking adherence.
                  </p>
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 bg-teal-400 hover:bg-teal-500 text-slate-950 font-bold text-xs rounded-xl transition-colors"
                  >
                    Go to Dashboard
                  </Link>
                </div>
              ) : (
                <ul className="space-y-3">
                  {habits.map((habit) => (
                    <li
                      key={habit.habitId}
                      className="p-4 rounded-2xl border border-slate-100 bg-slate-50/60 space-y-2"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {habit.name}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200/70">
                              {formatScheduleLabel(habit.schedule)}
                            </span>
                          </div>
                          {habit.minVersion && (
                            <p className="text-xs text-slate-500 mt-0.5">
                              Min: {habit.minVersion}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-xs font-semibold text-slate-600">
                          <span>
                            {habit.completedCount}/{habit.scheduledCount} done
                          </span>
                          {habit.skippedCount > 0 && (
                            <span className="text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                              {habit.skippedCount} skipped
                            </span>
                          )}
                          <span className="text-sm font-black text-slate-900">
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
                        className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden"
                      >
                        <div
                          className="h-full bg-teal-500 rounded-full transition-all"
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
