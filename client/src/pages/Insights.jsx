import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Flame, Search, Star } from "lucide-react";
import PageHero from "../components/PageHero";
import EmptyState from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import { HF_EASE } from "../components/ui/MotionPrimitives";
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

  const title = range === 1 ? "Daily completion pie" : "Period completion pie";

  return (
    <section
      aria-label={title}
      className="p-5 rounded-2xl bg-surface border border-line flex flex-col sm:flex-row items-center justify-between gap-5"
    >
      <svg
        viewBox="0 0 120 120"
        className="w-28 h-28 shrink-0"
        role="img"
        aria-label={`${title}: ${completed} completed, ${skipped} skipped, ${remaining} remaining out of ${total}`}
      >
        <circle
          cx="60"
          cy="60"
          r={PIE_RADIUS}
          fill="none"
          stroke="var(--hf-line-strong)"
          strokeWidth="14"
        />
        {skippedLen > 0 && (
          <circle
            cx="60"
            cy="60"
            r={PIE_RADIUS}
            fill="none"
            stroke="var(--hf-skip-text)"
            strokeWidth="14"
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
            strokeWidth="14"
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
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {completed}
        </text>
        <text
          x="60"
          y="74"
          textAnchor="middle"
          fill="var(--hf-ink-muted)"
          fontSize="11"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          of {total}
        </text>
      </svg>

      <div className="w-full flex-1 space-y-2.5 text-xs">
        <h2 className="text-sm font-medium text-ink">{title}</h2>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-ink-muted">
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: "var(--hf-accent)" }}
            />
            <span>Completed</span>
          </span>
          <span className="font-medium text-ink tabular-nums">{completed}</span>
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
          <span className="font-medium text-ink tabular-nums">{skipped}</span>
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
          <span className="font-medium text-ink tabular-nums">{remaining}</span>
        </div>
      </div>
    </section>
  );
}

function WeeklyRingsCard({ rings, bestWeekday }) {
  const hasAnyThisWeek = rings.some((r) => Number(r.completed || 0) > 0);

  return (
    <section
      aria-label="Weekly habit status"
      className="p-5 rounded-2xl bg-surface border border-line space-y-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
        <div>
          <h2 className="text-sm font-medium text-ink">Weekly habit status</h2>
          <p className="text-xs text-ink-subtle mt-0.5">This week (Sun–Sat)</p>
        </div>
        {bestWeekday ? (
          <span className="text-accent-text font-medium tabular-nums">
            Best: {bestWeekday.label} ({bestWeekday.rate}%)
          </span>
        ) : (
          <span className="text-ink-muted">No check-ins yet</span>
        )}
      </div>

      {rings.length > 0 ? (
        <div className="space-y-3">
          <div className="grid grid-cols-7 gap-1.5">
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
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-xs font-medium tabular-nums border ${
                      strong
                        ? "border-accent-text bg-accent-soft text-accent-text"
                        : "border-line-strong bg-surface-elevated text-ink-muted"
                    }`}
                  >
                    {ring.rate}%
                  </div>
                  <span className="text-xs text-ink-muted">
                    {ring.shortLabel}
                  </span>
                </div>
              );
            })}
          </div>
          {!hasAnyThisWeek && (
            <p className="text-xs text-ink-subtle">
              No check-ins logged this current week yet
            </p>
          )}
        </div>
      ) : (
        <p className="text-xs text-ink-muted pt-1">
          Complete habits across the week to populate your 7-day status rings.
        </p>
      )}
    </section>
  );
}

function CompletionCurveCard({ dailySeries }) {
  const prefersReduced = useReducedMotion();
  const [activeIdx, setActiveIdx] = useState(null);

  const width = 760;
  const height = 200;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const avgRate = useMemo(() => {
    if (!dailySeries.length) return 0;
    const sum = dailySeries.reduce((acc, d) => acc + (d.rate || 0), 0);
    return Math.round(sum / dailySeries.length);
  }, [dailySeries]);

  const { linePath, areaPath, coords } = useMemo(() => {
    if (!dailySeries.length) {
      return { linePath: "", areaPath: "", coords: [] };
    }
    const pts = dailySeries.map((pt, idx) => {
      const x =
        dailySeries.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (dailySeries.length - 1)) * plotW;
      const clampedRate = Math.max(0, Math.min(100, Number(pt.rate || 0)));
      const y = padTop + plotH - (clampedRate / 100) * plotH;
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), pt };
    });
    const line = pts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
      .join(" ");
    const baseY = padTop + plotH;
    const area = `${line} L ${pts[pts.length - 1].x} ${baseY} L ${pts[0].x} ${baseY} Z`;
    return { linePath: line, areaPath: area, coords: pts };
  }, [dailySeries, plotW, plotH]);

  const activePoint =
    activeIdx !== null && coords[activeIdx] ? coords[activeIdx].pt : null;

  return (
    <section
      aria-labelledby="completion-curve-heading"
      className="p-5 rounded-2xl bg-surface border border-line space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="completion-curve-heading"
            className="text-sm font-medium text-ink"
          >
            Completion curve
          </h2>
          <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
            {activePoint
              ? `${activePoint.dateKey}: ${activePoint.rate}% (${activePoint.completed}/${activePoint.scheduled} done)`
              : "Daily completion trend across the selected window"}
          </p>
        </div>
        {dailySeries.length > 0 && (
          <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-accent-soft text-accent-text border border-accent-line tabular-nums">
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
            className="w-full h-44 sm:h-52"
            role="img"
            aria-label={`Completion curve from ${dailySeries[0].dateKey} to ${
              dailySeries[dailySeries.length - 1].dateKey
            }, average rate ${avgRate}%`}
          >
            {/* Horizontal gridlines + Y-axis labels */}
            {[100, 50, 0].map((tick) => {
              const y = padTop + plotH - (tick / 100) * plotH;
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="var(--hf-line)"
                    strokeDasharray={tick === 50 ? "4 4" : undefined}
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="var(--hf-ink-subtle)"
                    fontSize="11"
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {tick}%
                  </text>
                </g>
              );
            })}

            {/* Area fill (<=20% opacity via token) */}
            <path d={areaPath} fill="var(--hf-accent-soft)" opacity="0.85" />

            {/* Animated trend line */}
            <motion.path
              key={`${dailySeries[0].dateKey}-${dailySeries.length}-${avgRate}`}
              d={linePath}
              fill="none"
              stroke="var(--hf-accent-text)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={prefersReduced ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={
                prefersReduced ? { duration: 0 } : { duration: 0.55, ease: HF_EASE }
              }
            />

            {/* Keyboard-focusable points */}
            {coords.length <= 31 &&
              coords.map((c, idx) => {
                const isActive = activeIdx === idx;
                return (
                  <circle
                    key={c.pt.dateKey}
                    cx={c.x}
                    cy={c.y}
                    r={isActive ? 5 : 3.2}
                    fill={isActive ? "var(--hf-surface)" : "var(--hf-accent)"}
                    stroke="var(--hf-accent-text)"
                    strokeWidth={isActive ? 2 : 0}
                    tabIndex={0}
                    role="button"
                    aria-label={`${c.pt.dateKey}: ${c.pt.rate}%`}
                    onFocus={() => setActiveIdx(idx)}
                    onBlur={() => setActiveIdx(null)}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onMouseLeave={() => setActiveIdx(null)}
                    className="cursor-pointer focus:outline-none"
                  />
                );
              })}

            {/* Start / End X-axis ticks */}
            <text
              x={padLeft}
              y={height - 6}
              textAnchor="start"
              fill="var(--hf-ink-subtle)"
              fontSize="11"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {dailySeries[0].dateKey}
            </text>
            <text
              x={width - padRight}
              y={height - 6}
              textAnchor="end"
              fill="var(--hf-ink-subtle)"
              fontSize="11"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {dailySeries[dailySeries.length - 1].dateKey}
            </text>
          </svg>
        </div>
      )}
    </section>
  );
}

function HabitAdherenceList({ habits, onNavigateDashboard }) {
  const prefersReduced = useReducedMotion();

  if (habits.length === 0) {
    return (
      <EmptyState
        title="No habits to analyze yet"
        description="Create your first habit on Today to start tracking adherence."
        actionLabel="Go to Today"
        onAction={onNavigateDashboard}
        className="border-0"
      />
    );
  }

  return (
    <ul className="divide-y divide-line">
      {habits.map((habit) => {
        const extraCount = Math.max(
          0,
          Number(habit.completedCount || 0) - Number(habit.scheduledCount || 0)
        );
        return (
          <li key={habit.habitId} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-ink">
                    {habit.name}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-xs font-medium text-ink-muted bg-surface-elevated border border-border-subtle">
                    {formatScheduleLabel(habit.schedule)}
                  </span>
                </div>
                {habit.minVersion && (
                  <p className="text-xs text-ink-subtle mt-0.5">
                    Min: {habit.minVersion}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-ink-muted shrink-0 tabular-nums">
                <span>
                  {habit.completedCount}/{habit.scheduledCount} done
                  {extraCount > 0 ? ` (+${extraCount} extra)` : ""}
                </span>
                {habit.skippedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-surface-elevated border border-line text-ink-muted">
                    {habit.skippedCount} skipped
                  </span>
                )}
                <span className="text-sm font-semibold text-ink">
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
              className="w-full h-2 bg-surface-muted rounded-full overflow-hidden"
            >
              <motion.div
                className="h-full w-full bg-accent rounded-full origin-left"
                initial={false}
                animate={{
                  scaleX: Math.max(0, Math.min(100, Number(habit.adherenceRate || 0))) / 100,
                }}
                transition={
                  prefersReduced ? { duration: 0 } : { duration: 0.35, ease: HF_EASE }
                }
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function Insights() {
  const prefersReduced = useReducedMotion();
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
    <div className="w-full font-sans text-ink">
      <div className="w-full space-y-5">
        {/* Hero, Tabs & Granularity Switcher */}
        <section className="rounded-2xl p-5 sm:p-6 bg-surface border border-line space-y-4">
          <PageHero
            eyebrow="Analytics and progress"
            title="Insights"
            subtitle={`Completion trends and per-habit adherence${
              data?.timeZone ? ` · ${data.timeZone}` : ""
            }`}
            rightSlot={
              <div
                role="tablist"
                aria-label="Insights sections"
                className="inline-flex rounded-lg p-1 bg-surface-elevated border border-border-subtle text-xs font-medium gap-1"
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
                      className={`relative min-h-[32px] px-3.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        selected ? "text-ink" : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {selected && (
                        <motion.span
                          layoutId="insights-tab-pill"
                          transition={
                            prefersReduced ? { duration: 0 } : { duration: 0.18, ease: HF_EASE }
                          }
                          className="absolute inset-0 rounded-md bg-surface border border-line"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            }
          />

          <div
            role="group"
            aria-label="Date range"
            className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-line"
          >
            {RANGES.map((opt) => {
              const active = range === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRange(opt.value)}
                  className={`hf-control min-h-[36px] px-3.5 rounded-lg text-xs font-medium cursor-pointer border ${
                    active
                      ? "bg-accent-soft text-accent-text border-accent-line"
                      : "bg-surface-elevated border-border-subtle text-ink-muted hover:text-ink"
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
            className="p-3.5 rounded-xl bg-danger-soft border border-danger-line text-danger text-sm font-medium text-center"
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
            {/* 4 Core KPI Cards (quiet numbers, tabular-nums) */}
            <section
              aria-label="Core performance metrics"
              className="grid grid-cols-2 lg:grid-cols-4 gap-4"
            >
              <div className="p-4 sm:p-5 rounded-2xl bg-surface border border-line">
                <p className="text-xs font-medium text-ink-muted">
                  Today&apos;s completion
                </p>
                <p className="text-2xl font-semibold text-ink mt-1 tabular-nums">
                  {todayCompletionDisplay}
                </p>
                <p className="text-xs text-ink-subtle mt-1 tabular-nums">
                  Active habits: {habits.length}
                </p>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-surface border border-line">
                <p className="text-xs font-medium text-ink-muted">
                  Total completions
                </p>
                <p className="text-2xl font-semibold text-ink mt-1 tabular-nums">
                  {data.totalCompleted}
                </p>
                <p className="text-xs text-ink-subtle mt-1 tabular-nums">
                  {data.totalCompleted} of {data.totalScheduled} scheduled
                </p>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-surface border border-line">
                <p className="text-xs font-medium text-ink-muted">
                  Completion rate
                </p>
                <p className="text-2xl font-semibold text-accent-text mt-1 tabular-nums">
                  {data.overallRate}%
                </p>
                <p className="text-xs text-ink-subtle mt-1 tabular-nums">
                  {data.startDate} to {data.endDate}
                </p>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-surface border border-line">
                <p className="text-xs font-medium text-ink-muted inline-flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-ink-subtle" strokeWidth={1.5} aria-hidden="true" />
                  <span>Best streak</span>
                </p>
                <p className="text-2xl font-semibold text-ink mt-1 tabular-nums">
                  {bestStreakValue}
                </p>
                <p className="text-xs text-ink-subtle mt-1 tabular-nums">
                  {bestStreakSub}
                </p>
              </div>
            </section>

            {/* Primary Full-Width Completion Curve */}
            <CompletionCurveCard dailySeries={dailySeries} />

            {/* Pie & Current-Week Rings */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <CompletionPieCard pieBreakdown={pieBreakdown} range={range} />
              <WeeklyRingsCard
                rings={weeklyRings}
                bestWeekday={data.bestWeekday}
              />
            </div>

            {/* Distinct range-wide weekday consistency list */}
            {weekdays.length > 0 && (
              <section
                aria-labelledby="weekday-breakdown-heading"
                className="rounded-2xl p-5 bg-surface border border-line space-y-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2
                    id="weekday-breakdown-heading"
                    className="text-sm font-medium text-ink"
                  >
                    Consistency by weekday
                  </h2>
                  <span className="text-xs text-ink-subtle tabular-nums">
                    {range === 1 ? "Today" : `Across ${range}-day window`}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {weekdays.map((wd) => {
                    const isBest = data.bestWeekday?.weekday === wd.weekday;
                    return (
                      <div
                        key={wd.weekday}
                        className="flex items-center gap-3 text-xs tabular-nums"
                      >
                        <div className="w-14 shrink-0 flex items-center gap-1 font-medium text-ink-muted">
                          <span>{wd.shortLabel}</span>
                          {isBest && (
                            <Star
                              aria-label="Best weekday"
                              className="w-3 h-3 text-accent-text"
                              strokeWidth={1.5}
                            />
                          )}
                        </div>
                        <div className="flex-1 h-2 bg-surface-muted rounded-full overflow-hidden">
                          <motion.div
                            className={`h-full w-full rounded-full origin-left ${
                              isBest ? "bg-accent" : "bg-line-strong"
                            }`}
                            initial={false}
                            animate={{
                              scaleX: Math.max(0, Math.min(100, Number(wd.rate || 0))) / 100,
                            }}
                            transition={
                              prefersReduced ? { duration: 0 } : { duration: 0.3, ease: HF_EASE }
                            }
                          />
                        </div>
                        <div className="w-20 shrink-0 text-right font-medium text-ink">
                          {wd.rate}%{" "}
                          <span className="text-ink-subtle font-normal">
                            ({wd.completed}/{wd.scheduled})
                          </span>
                        </div>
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
              className="rounded-2xl p-5 bg-surface border border-line space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="habit-adherence-heading"
                  className="text-sm font-medium text-ink"
                >
                  Per-habit adherence
                </h2>
                {habits.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("habits")}
                    className="text-xs font-medium text-accent-text hover:underline cursor-pointer"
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
            className="rounded-2xl p-5 bg-surface border border-line space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2
                  id="habits-tab-heading"
                  className="text-base font-medium text-ink"
                >
                  Per-habit adherence
                </h2>
                <p className="text-xs text-ink-muted">
                  Compare completion rates, minimums, and skipped check-ins
                </p>
              </div>

              {habits.length > 0 && (
                <div className="relative flex items-center sm:w-64">
                  <Search
                    className="w-4 h-4 text-ink-subtle absolute left-3 pointer-events-none"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    aria-label="Search habits"
                    placeholder="Search habits"
                    value={habitSearch}
                    onChange={(e) => setHabitSearch(e.target.value)}
                    className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-lg border border-line bg-surface-elevated text-sm text-ink placeholder:text-ink-subtle focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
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
                icon={<Check className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />}
                title="No matching habits"
                description={`No habits matched "${habitSearch}".`}
                actionLabel="Clear search"
                onAction={() => setHabitSearch("")}
                className="border-0"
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
    </div>
  );
}
