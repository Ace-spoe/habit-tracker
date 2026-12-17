import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCheck,
  faFire,
  faMagnifyingGlass,
  faStar,
} from "@fortawesome/free-solid-svg-icons";
import PageHero from "../components/PageHero";
import EmptyState from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import CategoryIcon from "../features/habits/CategoryIcon";
import { formatScheduleLabel } from "../features/habits/scheduleUtils";
import WeeklyReviewCard from "../features/retention/WeeklyReviewCard";
import { useOverviewStats } from "../hooks/useHabits";

const RANGES = [
  { value: 1, label: "Daily" },
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
];

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "habits", label: "Habits" },
];

const PIE_RADIUS = 44;
const PIE_CIRCUMFERENCE = 2 * Math.PI * PIE_RADIUS;

function CompletionPieCard({ pieBreakdown, range }) {
  const total = Math.max(0, Number(pieBreakdown?.total || 0));
  const completed = Math.max(0, Number(pieBreakdown?.completed || 0));
  const skipped = Math.max(0, Number(pieBreakdown?.skipped || 0));
  const remaining = Math.max(0, Number(pieBreakdown?.remaining || 0));

  const completedLen = total > 0 ? (completed / total) * PIE_CIRCUMFERENCE : 0;
  const skippedLen = total > 0 ? (skipped / total) * PIE_CIRCUMFERENCE : 0;
  const completedOffset = 0;
  const skippedOffset = -completedLen;

  const title = range === 1 ? "Daily Completion Pie" : "Period Completion Pie";

  return (
    <section
      aria-label={title}
      className="p-5 rounded-3xl hf-glass-card flex flex-col sm:flex-row items-center justify-between gap-5"
    >
      <svg
        viewBox="0 0 120 120"
        className="w-32 h-32 shrink-0"
        role="img"
        aria-label={`${title}: ${completed} completed, ${skipped} skipped, ${remaining} remaining out of ${total}`}
      >
        <circle
          cx="60"
          cy="60"
          r={PIE_RADIUS}
          fill="none"
          stroke="var(--hf-line-strong)"
          strokeWidth="16"
        />
        {skippedLen > 0 && (
          <circle
            cx="60"
            cy="60"
            r={PIE_RADIUS}
            fill="none"
            stroke="var(--hf-skip-text)"
            strokeWidth="16"
            strokeDasharray={`${skippedLen} ${PIE_CIRCUMFERENCE}`}
            strokeDashoffset={skippedOffset}
            transform="rotate(-90 60 60)"
          />
        )}
        {completedLen > 0 && (
          <circle
            cx="60"
            cy="60"
            r={PIE_RADIUS}
            fill="none"
            stroke="var(--hf-accent)"
            strokeWidth="16"
            strokeDasharray={`${completedLen} ${PIE_CIRCUMFERENCE}`}
            strokeDashoffset={completedOffset}
            transform="rotate(-90 60 60)"
          />
        )}
        <text
          x="60"
          y="58"
          textAnchor="middle"
          fill="var(--hf-ink)"
          fontSize="16"
          fontWeight="600"
        >
          {completed}
        </text>
        <text
          x="60"
          y="74"
          textAnchor="middle"
          fill="var(--hf-ink-muted)"
          fontSize="10"
        >
          of {total}
        </text>
      </svg>

      <div className="w-full flex-1 space-y-2.5 text-xs">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-ink-muted">
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: "var(--hf-accent)" }}
            />
            <span>Completed</span>
          </span>
          <span className="font-semibold text-ink">{completed}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-ink-muted">
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: "var(--hf-skip-text)" }}
            />
            <span>Skipped</span>
          </span>
          <span className="font-semibold text-ink">{skipped}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-ink-muted">
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: "var(--hf-line-strong)" }}
            />
            <span>Remaining</span>
          </span>
          <span className="font-semibold text-ink">{remaining}</span>
        </div>
      </div>
    </section>
  );
}

function WeeklyRingsCard({ rings, bestWeekday }) {
  return (
    <section
      aria-label="Weekly habit status"
      className="p-5 rounded-3xl hf-glass-card space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
        <h2 className="text-sm font-semibold text-ink">Weekly Habit Status</h2>
        {bestWeekday ? (
          <span className="text-accent-text font-semibold">
            Best: {bestWeekday.label} ({bestWeekday.rate}%)
          </span>
        ) : (
          <span className="text-ink-muted">No check-ins yet</span>
        )}
      </div>

      {rings.length > 0 ? (
        <div className="grid grid-cols-7 gap-1.5 pt-1">
          {rings.map((ring) => {
            const strong = ring.rate >= 80;
            const ringKey = ring.dateKey || `${ring.weekday}-${ring.shortLabel}`;
            return (
              <div
                key={ringKey}
                aria-label={`${ring.shortLabel}: ${ring.completed} of ${ring.scheduled} (${ring.rate}%)`}
                className="flex flex-col items-center gap-1.5"
              >
                <div
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-[11px] font-semibold border-2 ${
                    strong
                      ? "border-accent-text bg-accent-soft text-accent-soft-ink"
                      : "border-line-strong bg-nested text-ink-muted"
                  }`}
                >
                  {ring.rate}%
                </div>
                <span className="text-[11px] text-ink-muted font-medium">
                  {ring.shortLabel}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-ink-muted pt-2">
          Complete habits across the week to populate your 7-day status rings.
        </p>
      )}
    </section>
  );
}

function CompletionCurveCard({ dailySeries }) {
  const width = 320;
  const height = 100;
  const padX = 8;
  const padY = 10;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const avgRate = useMemo(() => {
    if (!dailySeries.length) return 0;
    const sum = dailySeries.reduce((acc, d) => acc + (d.rate || 0), 0);
    return Math.round(sum / dailySeries.length);
  }, [dailySeries]);

  const { linePoints, areaPoints, coords } = useMemo(() => {
    if (!dailySeries.length) {
      return { linePoints: "", areaPoints: "", coords: [] };
    }
    const pts = dailySeries.map((pt, idx) => {
      const x =
        dailySeries.length === 1
          ? padX + plotW / 2
          : padX + (idx / (dailySeries.length - 1)) * plotW;
      const clampedRate = Math.max(0, Math.min(100, Number(pt.rate || 0)));
      const y = padY + plotH - (clampedRate / 100) * plotH;
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), pt };
    });
    const line = pts.map((p) => `${p.x},${p.y}`).join(" ");
    const firstX = pts[0].x;
    const lastX = pts[pts.length - 1].x;
    const baseY = padY + plotH;
    const area = `${firstX},${baseY} ${line} ${lastX},${baseY}`;
    return { linePoints: line, areaPoints: area, coords: pts };
  }, [dailySeries, plotW, plotH]);

  return (
    <section
      aria-labelledby="completion-curve-heading"
      className="p-5 rounded-3xl hf-glass-card space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="completion-curve-heading"
            className="text-sm font-semibold text-ink"
          >
            Completion Curve
          </h2>
          <p className="text-xs text-ink-muted">
            Daily completion trend across the selected window
          </p>
        </div>
        {dailySeries.length > 0 && (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-accent-soft text-accent-soft-ink">
            Avg {avgRate}%
          </span>
        )}
      </div>

      {dailySeries.length === 0 ? (
        <p className="text-xs text-ink-muted py-4">
          Daily trend points will appear once completion data is available.
        </p>
      ) : (
        <div className="space-y-2">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-28 overflow-visible"
            role="img"
            aria-label={`Completion curve from ${dailySeries[0].dateKey} to ${
              dailySeries[dailySeries.length - 1].dateKey
            }, average rate ${avgRate}%`}
          >
            <line
              x1={padX}
              y1={padY + plotH}
              x2={width - padX}
              y2={padY + plotH}
              stroke="var(--hf-line)"
              strokeWidth="1"
            />
            <line
              x1={padX}
              y1={padY + plotH / 2}
              x2={width - padX}
              y2={padY + plotH / 2}
              stroke="var(--hf-line)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <polygon points={areaPoints} fill="var(--hf-accent-soft)" />
            <polyline
              fill="none"
              stroke="var(--hf-accent-text)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={linePoints}
            />
            {coords.length <= 31 &&
              coords.map((c) => (
                <circle
                  key={c.pt.dateKey}
                  cx={c.x}
                  cy={c.y}
                  r="2.8"
                  fill="var(--hf-accent)"
                />
              ))}
          </svg>

          <div className="flex items-center justify-between text-[11px] text-ink-muted">
            <span>{dailySeries[0].dateKey}</span>
            <span>{dailySeries[dailySeries.length - 1].dateKey}</span>
          </div>
        </div>
      )}
    </section>
  );
}

function HabitAdherenceList({ habits, onNavigateDashboard }) {
  if (habits.length === 0) {
    return (
      <EmptyState
        title="No habits to analyze yet"
        description="Create your first habit on the Today dashboard to start tracking adherence."
        actionLabel="Go to Dashboard"
        onAction={onNavigateDashboard}
        className="border-0 shadow-none"
      />
    );
  }

  return (
    <ul className="space-y-3">
      {habits.map((habit) => (
        <li
          key={habit.habitId}
          className="p-4 rounded-2xl hf-nested-card space-y-2.5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-accent-soft text-accent-soft-ink flex items-center justify-center shrink-0 mt-0.5">
                <CategoryIcon
                  category={habit.category || "Other"}
                  icon={habit.icon}
                  className="w-3.5 h-3.5"
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-ink">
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
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold text-ink-muted shrink-0">
              <span>
                {habit.completedCount}/{habit.scheduledCount} done
              </span>
              {habit.skippedCount > 0 && (
                <span
                  className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                  style={{
                    backgroundColor: "var(--hf-skip-bg)",
                    color: "var(--hf-skip-text)",
                  }}
                >
                  {habit.skippedCount} skipped
                </span>
              )}
              <span className="text-sm font-bold text-ink">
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
            className="w-full h-2.5 bg-surface rounded-full overflow-hidden border border-border-subtle"
          >
            <div
              className="h-full bg-accent rounded-full transition-all"
              style={{ width: `${habit.adherenceRate}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function Insights() {
  const [activeTab, setActiveTab] = useState("overview");
  const [range, setRange] = useState(30);
  const [habitSearch, setHabitSearch] = useState("");
  const navigate = useNavigate();

  const { data, isLoading, error } = useOverviewStats(range);

  const habits = useMemo(() => data?.habits || [], [data]);
  const weekdays = useMemo(() => data?.weekdays || [], [data]);
  const dailySeries = useMemo(() => data?.dailySeries || [], [data]);
  const weeklyRings = useMemo(() => {
    if (Array.isArray(data?.weeklyRings) && data.weeklyRings.length > 0) {
      return data.weeklyRings;
    }
    return weekdays;
  }, [data, weekdays]);

  const pieBreakdown = useMemo(() => {
    if (data?.pieBreakdown) return data.pieBreakdown;
    const completed = Number(data?.totalCompleted || 0);
    const scheduled = Number(data?.totalScheduled || 0);
    const remaining = Math.max(0, scheduled - completed);
    return {
      completed,
      skipped: 0,
      remaining,
      total: completed + remaining,
    };
  }, [data]);

  const filteredHabits = useMemo(() => {
    const q = habitSearch.trim().toLowerCase();
    if (!q) return habits;
    return habits.filter((h) => h.name.toLowerCase().includes(q));
  }, [habits, habitSearch]);

  const todayCompletionDisplay = data?.streakSummary
    ? `${data.streakSummary.todayCompleted} / ${data.streakSummary.todayScheduled}`
    : `${habits.filter((h) => h.completedCount > 0).length} / ${habits.length}`;

  const bestStreakValue = data?.streakSummary
    ? `${data.streakSummary.allTimeBestStreak} ${
        data.streakSummary.allTimeBestStreak === 1 ? "Day" : "Days"
      }`
    : `${habits.length} ${habits.length === 1 ? "Habit" : "Habits"}`;

  const bestStreakSub = data?.streakSummary
    ? `Current best: ${data.streakSummary.currentBestStreak}d`
    : `Window: ${data?.startDate || ""} to ${data?.endDate || ""}`;

  return (
    <main className="w-full py-4 sm:py-6 px-3 sm:px-6 font-sans text-ink">
      <div className="max-w-5xl mx-auto space-y-4">
        {/* Hero, Tabs & Granularity Switcher */}
        <section className="rounded-3xl p-4 sm:p-6 hf-glass-card space-y-4">
          <PageHero
            eyebrow="Analytics & Progress"
            title="Insights"
            subtitle={`Daily completion pie, weekly consistency, and per-habit adherence${
              data?.timeZone ? ` (${data.timeZone})` : ""
            }`}
            rightSlot={
              <div
                role="tablist"
                aria-label="Insights sections"
                className="inline-flex rounded-xl p-1 hf-nested-card text-xs font-medium gap-1"
              >
                {TABS.map((tab) => {
                  const selected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveTab(tab.id)}
                      className={`min-h-[36px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        selected
                          ? "bg-accent text-accent-ink shadow-sm"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            }
          />

          <div
            role="group"
            aria-label="Date range"
            className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border-subtle"
          >
            {RANGES.map((opt) => {
              const active = range === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRange(opt.value)}
                  className={`hf-btn-lively min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-accent-soft text-accent-soft-ink border border-accent-line"
                      : "hf-nested-card text-ink-muted hover:text-ink"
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
            {error.message || "Failed to load insights stats"}
          </div>
        )}

        {isLoading && (
          <div
            className="grid grid-cols-1 md:grid-cols-3 gap-4"
            role="status"
            aria-label="Calculating your insights"
          >
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        )}

        {!isLoading && !error && data && activeTab === "overview" && (
          <>
            {/* 4 Core KPI Cards */}
            <section
              aria-label="Core performance metrics"
              className="p-4 rounded-3xl hf-glass-card grid grid-cols-2 sm:grid-cols-4 gap-3"
            >
              <div className="p-3.5 rounded-2xl hf-nested-card">
                <p className="text-xs font-medium text-ink-muted">
                  Today&apos;s Completion
                </p>
                <p className="text-xl sm:text-2xl font-semibold text-accent-text mt-1">
                  {todayCompletionDisplay}
                </p>
                <p className="text-[11px] text-ink-subtle mt-1">
                  Active habits: {habits.length}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl hf-nested-card">
                <p className="text-xs font-medium text-ink-muted">
                  Total Completions
                </p>
                <p className="text-xl sm:text-2xl font-semibold text-ink mt-1">
                  {data.totalCompleted}
                </p>
                <p className="text-[11px] text-ink-subtle mt-1">
                  {data.totalCompleted} of {data.totalScheduled} scheduled
                </p>
              </div>

              <div className="p-3.5 rounded-2xl hf-nested-card">
                <p className="text-xs font-medium text-ink-muted">
                  Completion Rate
                </p>
                <p className="text-xl sm:text-2xl font-semibold text-success mt-1">
                  {data.overallRate}%
                </p>
                <p className="text-[11px] text-ink-subtle mt-1">
                  Window: {data.startDate} to {data.endDate}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl hf-nested-card">
                <p className="text-xs font-medium text-ink-muted inline-flex items-center gap-1">
                  <FontAwesomeIcon
                    icon={faFire}
                    aria-hidden="true"
                    className="w-3 h-3 text-warning"
                  />
                  <span>Best Streak</span>
                </p>
                <p className="text-xl sm:text-2xl font-semibold text-warning mt-1">
                  {bestStreakValue}
                </p>
                <p className="text-[11px] text-ink-subtle mt-1">
                  {bestStreakSub}
                </p>
              </div>
            </section>

            {/* Pie & 7-Day Weekly Rings */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <CompletionPieCard pieBreakdown={pieBreakdown} range={range} />
              <WeeklyRingsCard
                rings={weeklyRings}
                bestWeekday={data.bestWeekday}
              />
            </div>

            {/* Completion Curve */}
            <CompletionCurveCard dailySeries={dailySeries} />

            {/* Consistency by Weekday */}
            {weekdays.length > 0 && (
              <section
                aria-labelledby="weekday-breakdown-heading"
                className="rounded-3xl p-5 hf-glass-card space-y-4"
              >
                <h2
                  id="weekday-breakdown-heading"
                  className="text-sm font-semibold uppercase tracking-wider text-ink-muted"
                >
                  Consistency by Weekday
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-7 gap-2.5">
                  {weekdays.map((wd) => {
                    const isBest = data.bestWeekday?.weekday === wd.weekday;
                    return (
                      <div
                        key={wd.weekday}
                        className={`p-3 rounded-2xl border text-center ${
                          isBest
                            ? "bg-accent-soft border-accent-line"
                            : "hf-nested-card border-border-subtle"
                        }`}
                      >
                        <div className="flex items-center justify-center gap-1 text-xs font-bold text-ink-muted">
                          <span>{wd.shortLabel}</span>
                          {isBest && (
                            <FontAwesomeIcon
                              icon={faStar}
                              aria-label="Best weekday"
                              className="w-3 h-3 text-accent-text"
                            />
                          )}
                        </div>
                        <p className="text-lg font-bold text-ink mt-1">
                          {wd.rate}%
                        </p>
                        <p className="text-[11px] text-ink-subtle">
                          {wd.completed}/{wd.scheduled}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <WeeklyReviewCard />

            {/* Per-Habit Adherence */}
            <section
              aria-labelledby="habit-adherence-heading"
              className="rounded-3xl p-5 hf-glass-card space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="habit-adherence-heading"
                  className="text-sm font-semibold uppercase tracking-wider text-ink-muted"
                >
                  Per-Habit Adherence
                </h2>
                {habits.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("habits")}
                    className="text-xs font-semibold text-accent-text hover:underline cursor-pointer"
                  >
                    Detailed view
                  </button>
                )}
              </div>

              <HabitAdherenceList
                habits={habits}
                onNavigateDashboard={() => navigate("/dashboard")}
              />
            </section>
          </>
        )}

        {!isLoading && !error && data && activeTab === "habits" && (
          <section
            aria-labelledby="habits-tab-heading"
            className="rounded-3xl p-5 hf-glass-card space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2
                  id="habits-tab-heading"
                  className="text-base font-semibold text-ink"
                >
                  Per-Habit Adherence
                </h2>
                <p className="text-xs text-ink-muted">
                  Compare completion rates, minimums, and skipped check-ins
                </p>
              </div>

              {habits.length > 0 && (
                <div className="relative flex items-center sm:w-64">
                  <FontAwesomeIcon
                    icon={faMagnifyingGlass}
                    aria-hidden="true"
                    className="w-3.5 h-3.5 text-ink-subtle absolute left-3.5 pointer-events-none"
                  />
                  <input
                    type="text"
                    aria-label="Search habits"
                    placeholder="Search habits..."
                    value={habitSearch}
                    onChange={(e) => setHabitSearch(e.target.value)}
                    className="w-full min-h-[40px] pl-9 pr-3.5 py-2 rounded-xl hf-nested-card text-xs text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-focus-ring"
                  />
                </div>
              )}
            </div>

            {habits.length === 0 ? (
              <HabitAdherenceList
                habits={[]}
                onNavigateDashboard={() => navigate("/dashboard")}
              />
            ) : filteredHabits.length === 0 ? (
              <EmptyState
                icon={
                  <FontAwesomeIcon
                    icon={faCheck}
                    aria-hidden="true"
                    className="w-4 h-4"
                  />
                }
                title="No matching habits"
                description={`No habits matched "${habitSearch}".`}
                actionLabel="Clear search"
                onAction={() => setHabitSearch("")}
                className="border-0 shadow-none"
              />
            ) : (
              <HabitAdherenceList
                habits={filteredHabits}
                onNavigateDashboard={() => navigate("/dashboard")}
              />
            )}
          </section>
        )}
      </div>
    </main>
  );
}
