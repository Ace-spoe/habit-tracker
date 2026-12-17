import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { m, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBorderAll,
  faCalendarDays,
  faList,
  faPlus,
} from "@fortawesome/free-solid-svg-icons";
const HabitDetail = lazy(() => import("./HabitDetail"));
import HabitFormDialog from "../features/habits/HabitFormDialog";
import NoteDialog from "../features/habits/NoteDialog";
import TodayView from "../features/habits/TodayView";
import OnboardingFlow from "../features/onboarding/OnboardingFlow";
import PushPermissionPrompt from "../features/reminders/PushPermissionPrompt";
import ComebackBanner from "../features/retention/ComebackBanner";
import CategoryIcon from "../features/habits/CategoryIcon";
import PageHero from "../components/PageHero";
import { SkeletonCard } from "../components/ui/Skeleton";
import EmptyState from "../components/ui/EmptyState";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/Select";
import { HABIT_CATEGORIES, getColorLabel } from "../features/habits/categoryConstants";
import {
  canSkipHabit,
  formatScheduleLabel,
  formatStreakText,
  getEffectiveSchedule,
  groupHabitsForToday,
} from "../features/habits/scheduleUtils";
import { useAuth } from "../context/AuthContext";
import {
  addDaysToDateKey,
  formatDateKeyLabel,
  getHeatmapRange,
  getIsoWeekdayFromDateKey,
  getTodayDateKey,
} from "../lib/dateKey";
import {
  useCheckInHabit,
  useCreateHabit,
  useDeleteHabit,
  useHabitCompletions,
  useHabits,
  useUpdateHabit,
} from "../hooks/useHabits";
import { useCompletionsRange } from "../hooks/useActivity";

const SearchIcon = () => (
  <svg className="w-4 h-4 text-ink-subtle" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
  </svg>
);

const ChevronLeftIcon = () => (
  <svg className="w-4 h-4" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
  </svg>
);

const ChevronRightIcon = () => (
  <svg className="w-4 h-4" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
  </svg>
);

function computeInspectorStats(habit, completions, todayDateKey) {
  const byDate = new Map();
  let totalDone12w = 0;
  let monthlyDone = 0;
  let latestNote = "";

  const monthFrom = addDaysToDateKey(todayDateKey, -29);
  const sorted = [...(completions || [])].sort((a, b) =>
    a.dateKey < b.dateKey ? 1 : -1
  );

  for (const item of sorted) {
    if (!item?.dateKey) continue;
    byDate.set(item.dateKey, item);
    if (item.status === "done") {
      totalDone12w += 1;
      if (item.dateKey >= monthFrom && item.dateKey <= todayDateKey) {
        monthlyDone += 1;
      }
    }
    if (!latestNote && typeof item.note === "string" && item.note.trim()) {
      latestNote = `${formatDateKeyLabel(item.dateKey)}: "${item.note.trim()}"`;
    }
  }

  const schedule = getEffectiveSchedule(habit);
  let monthlyRate;
  if (schedule.type === "timesPerWeek") {
    const target = (schedule.target || 1) * 4;
    monthlyRate = target > 0 ? Math.min(100, Math.round((monthlyDone / target) * 100)) : 0;
  } else if (schedule.type === "timesPerMonth") {
    const target = schedule.target || 1;
    monthlyRate = target > 0 ? Math.min(100, Math.round((monthlyDone / target) * 100)) : 0;
  } else {
    let eligible = 0;
    let done = 0;
    let cursor = monthFrom;
    let guard = 0;
    while (cursor <= todayDateKey && guard < 35) {
      guard += 1;
      const entry = byDate.get(cursor);
      const status = entry?.status;
      if (schedule.type === "weekdays") {
        const weekday = getIsoWeekdayFromDateKey(cursor);
        const scheduled =
          Array.isArray(schedule.days) && schedule.days.includes(weekday);
        if (scheduled && status !== "skipped") {
          eligible += 1;
          if (status === "done") done += 1;
        }
      } else if (status !== "skipped") {
        eligible += 1;
        if (status === "done") done += 1;
      }
      cursor = addDaysToDateKey(cursor, 1);
    }
    monthlyRate = eligible > 0 ? Math.round((done / eligible) * 100) : 0;
  }

  return { byDate, monthlyDone, totalDone12w, monthlyRate, latestNote };
}

function DesktopHabitInspector({
  habit,
  todayDateKey,
  scheduledTodayTotal,
  doneCount,
  progressPct,
  totalHabits,
  onOpenFullDetail,
}) {
  const heatmapRange = useMemo(
    () => getHeatmapRange(todayDateKey, 12),
    [todayDateKey]
  );

  const { data: completionsResponse, isLoading } = useHabitCompletions(
    habit?._id,
    {
      from: heatmapRange.from,
      to: todayDateKey,
      enabled: Boolean(habit),
    }
  );

  const completions = useMemo(
    () => completionsResponse?.data || [],
    [completionsResponse]
  );
  const { byDate, monthlyDone, totalDone12w, monthlyRate, latestNote } = useMemo(
    () => (habit ? computeInspectorStats(habit, completions, todayDateKey) : { byDate: new Map(), monthlyDone: 0, totalDone12w: 0, monthlyRate: 0, latestNote: "" }),
    [habit, completions, todayDateKey]
  );

  const weeks = useMemo(() => {
    const cols = [];
    for (let w = 0; w < 12; w += 1) {
      const col = [];
      for (let d = 0; d < 7; d += 1) {
        const offset = w * 7 + d;
        if (offset < heatmapRange.totalDays) {
          col.push(addDaysToDateKey(heatmapRange.from, offset));
        }
      }
      cols.push(col);
    }
    return cols;
  }, [heatmapRange]);

  if (!habit) {
    return (
      <aside
        aria-label="Habit inspector"
        className="hidden lg:block lg:col-span-5 lg:sticky lg:top-6 rounded-3xl p-5 sm:p-6 space-y-5 hf-glass-card"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Habit Inspector
            </h2>
            <p className="text-xs text-ink-muted">
              Select a habit card to inspect its 12-week streak board
            </p>
          </div>
          <Link
            to="/habits"
            className="hf-btn-lively min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium hf-nested-card text-ink hover:text-accent-text inline-flex items-center shrink-0"
          >
            Manage
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-3.5 rounded-2xl hf-nested-card">
            <div className="text-xs text-ink-muted">Completed Today</div>
            <div className="text-lg font-semibold mt-1 text-success">
              {doneCount} / {scheduledTodayTotal}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl hf-nested-card">
            <div className="text-xs text-ink-muted">Daily Progress</div>
            <div className="text-lg font-semibold mt-1 text-accent-text">
              {progressPct}%
            </div>
          </div>
          <div className="p-3.5 rounded-2xl hf-nested-card">
            <div className="text-xs text-ink-muted">Active Habits</div>
            <div className="text-lg font-semibold mt-1 text-ink">
              {totalHabits}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl hf-nested-card">
            <div className="text-xs text-ink-muted">Edit Window</div>
            <div className="text-lg font-semibold mt-1 text-warning">
              Today Only
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl hf-nested-card text-xs text-ink-muted leading-relaxed">
          Tap any habit card on the left to preview its 30-day rate, 12-week streak board, and recent reflection notes. Click the habit title anytime to open the full calendar.
        </div>
      </aside>
    );
  }

  const scheduleLabel = formatScheduleLabel(getEffectiveSchedule(habit));
  const currentStreak = habit.currentStreak ?? habit.streak ?? 0;
  const bestStreak = habit.bestStreak ?? currentStreak;

  return (
    <aside
      aria-label="Selected habit details"
      className="hidden lg:block lg:col-span-5 lg:sticky lg:top-6 rounded-3xl p-5 sm:p-6 space-y-5 hf-glass-card"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            aria-hidden="true"
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-accent-soft text-accent-soft-ink border border-accent-line/60"
            style={
              habit.color
                ? { backgroundColor: `${habit.color}22`, color: habit.color }
                : undefined
            }
          >
            <CategoryIcon
              icon={habit.icon}
              category={habit.category || "Other"}
              className="w-4 h-4"
            />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-ink truncate">
              {habit.name}
            </h2>
            <p className="text-xs text-ink-muted truncate">
              {scheduleLabel}
              {habit.category ? ` · ${habit.category}` : ""}
            </p>
          </div>
        </div>

        <Link
          to="/habits"
          className="hf-btn-lively min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium hf-nested-card text-ink hover:text-accent-text inline-flex items-center shrink-0"
        >
          Manage
        </Link>
      </div>

      {/* Compact Metrics Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-3.5 rounded-2xl hf-nested-card">
          <div className="text-xs text-ink-muted">30-Day Check-ins</div>
          <div className="text-lg font-semibold mt-1 text-success">
            {isLoading ? "…" : `${monthlyDone} Days`}
          </div>
        </div>
        <div className="p-3.5 rounded-2xl hf-nested-card">
          <div className="text-xs text-ink-muted">12-Week Total</div>
          <div className="text-lg font-semibold mt-1 text-ink">
            {isLoading ? "…" : `${totalDone12w} Days`}
          </div>
        </div>
        <div className="p-3.5 rounded-2xl hf-nested-card">
          <div className="text-xs text-ink-muted">Monthly Rate</div>
          <div className="text-lg font-semibold mt-1 text-accent-text">
            {isLoading ? "…" : `${monthlyRate}%`}
          </div>
        </div>
        <div className="p-3.5 rounded-2xl hf-nested-card">
          <div className="text-xs text-ink-muted">Current / Best</div>
          <div className="text-lg font-semibold mt-1 text-warning">
            {currentStreak}d / {bestStreak}d
          </div>
        </div>
      </div>

      {/* 12-Week Visual Streak Board */}
      <section
        aria-label="Streak Board (12 Weeks)"
        className="p-4 rounded-2xl hf-nested-card space-y-3"
      >
        <div className="flex items-center justify-between text-xs">
          <h3 className="font-semibold text-ink">Streak Board (12 Weeks)</h3>
          <span className="text-ink-muted">Less ··· More</span>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {weeks.map((col, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1.5">
              {col.map((dateKey) => {
                const entry = byDate.get(dateKey);
                const status = entry?.status;
                const isFuture = dateKey > todayDateKey;
                const isToday = dateKey === todayDateKey;
                let bgStyle = { background: "var(--hf-heat-0)" };
                let titleText = `${formatDateKeyLabel(dateKey)}: ${
                  isFuture ? "Upcoming" : "Not completed"
                }`;
                if (status === "done") {
                  bgStyle = { background: "var(--hf-heat-3)" };
                  titleText = `${formatDateKeyLabel(dateKey)}: Completed`;
                } else if (status === "skipped") {
                  bgStyle = { background: "var(--hf-skip-bg)", border: "1px solid var(--hf-skip-text)" };
                  titleText = `${formatDateKeyLabel(dateKey)}: Skipped`;
                }
                return (
                  <div
                    key={dateKey}
                    title={titleText}
                    style={bgStyle}
                    className={`w-4 h-4 rounded ${
                      isToday ? "ring-1 ring-ink ring-offset-1" : ""
                    }`}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-muted pt-1 border-t border-border-subtle">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded inline-block" style={{ background: "var(--hf-heat-3)" }} />
            Done
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded inline-block" style={{ background: "var(--hf-skip-bg)", border: "1px solid var(--hf-skip-text)" }} />
            Skipped
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded inline-block" style={{ background: "var(--hf-heat-0)" }} />
            Empty
          </span>
        </div>
      </section>

      {/* Habit Log & Full Detail Trigger */}
      <div className="p-4 rounded-2xl hf-nested-card space-y-2">
        <div className="flex items-center justify-between text-xs">
          <h3 className="font-semibold text-ink">Habit Log</h3>
          {habit.minVersion && (
            <span className="text-ink-muted truncate max-w-[180px]">
              Min: {habit.minVersion}
            </span>
          )}
        </div>
        <p className="text-xs text-ink-muted">
          {latestNote || "No reflection logged yet in the last 12 weeks."}
        </p>
      </div>

      <button
        type="button"
        onClick={() => onOpenFullDetail(habit._id)}
        className="hf-btn-lively w-full min-h-[44px] px-4 py-2.5 rounded-xl hf-nested-card hover:border-accent-line text-xs font-semibold text-ink inline-flex items-center justify-center gap-2 cursor-pointer"
      >
        <FontAwesomeIcon icon={faCalendarDays} className="w-3.5 h-3.5 text-accent-text" aria-hidden="true" />
        <span>Open Calendar &amp; Heatmap</span>
      </button>
    </aside>
  );
}

const Dashboard = () => {
  const { user } = useAuth();
  const [selectedHabitId, setSelectedHabitId] = useState(null);
  const [inspectedHabitId, setInspectedHabitId] = useState(null);
  const [viewMode, setViewMode] = useState("list");
  const [err, setErr] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [dialogError, setDialogError] = useState("");
  const [noteHabit, setNoteHabit] = useState(null);
  const [noteError, setNoteError] = useState("");
  const [showPushPrompt, setShowPushPrompt] = useState(false);
  const [pushPromptDismissed, setPushPromptDismissed] = useState(false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("asc");
  const [page, setPage] = useState(1);
  const [limit] = useState(20);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    function handleNewHabitEvent(event) {
      event.preventDefault();
      setErr("");
      setDialogError("");
      setEditingHabit(null);
      setDialogOpen(true);
    }
    window.addEventListener("habitflow:new-habit", handleNewHabitEvent);
    return () => window.removeEventListener("habitflow:new-habit", handleNewHabitEvent);
  }, []);

  const {
    data: habitsResponse,
    isLoading: loading,
    error: queryError,
  } = useHabits({
    search: debouncedSearch,
    category: category || undefined,
    archived: showArchived ? "true" : "false",
    sortBy,
    sortOrder,
    page,
    limit,
  });

  const createHabitMutation = useCreateHabit();
  const updateHabitMutation = useUpdateHabit();
  const deleteHabitMutation = useDeleteHabit();
  const checkInMutation = useCheckInHabit();

  const habits = useMemo(() => habitsResponse?.data || [], [habitsResponse]);
  const pagination = habitsResponse?.pagination || {
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
  };
  const displayErr = err || queryError?.message || "";
  const todayDateKey = getTodayDateKey(user?.timezone);
  const sevenDaysFrom = addDaysToDateKey(todayDateKey, -6);

  const { data: rangeResponse } = useCompletionsRange(sevenDaysFrom, todayDateKey, {
    enabled: !showArchived && habits.length > 0,
  });

  const completionsByHabitDate = useMemo(() => {
    const map = new Map();
    for (const item of rangeResponse?.data || []) {
      if (item?.habitId && item?.dateKey) {
        map.set(`${item.habitId}:${item.dateKey}`, item);
      }
    }
    return map;
  }, [rangeResponse]);

  const { dueToday, done } = useMemo(
    () => groupHabitsForToday(habits, todayDateKey),
    [habits, todayDateKey]
  );
  const scheduledTodayTotal = dueToday.length + done.length;
  const progressPct = scheduledTodayTotal
    ? Math.round((done.length / scheduledTodayTotal) * 100)
    : 0;

  function openCreateDialog() {
    setErr("");
    setDialogError("");
    setEditingHabit(null);
    setDialogOpen(true);
  }

  function openEditDialog(habit) {
    setErr("");
    setDialogError("");
    setEditingHabit(habit);
    setDialogOpen(true);
  }

  async function handleDialogSubmit({
    name,
    schedule,
    minVersion,
    category: nextCategory,
    color: nextColor,
    icon: nextIcon,
    reminder,
  }) {
    setDialogError("");
    try {
      if (editingHabit) {
        await updateHabitMutation.mutateAsync({
          id: editingHabit._id,
          name,
          schedule,
          minVersion,
          category: nextCategory,
          color: nextColor,
          icon: nextIcon,
          reminder,
        });
      } else {
        await createHabitMutation.mutateAsync({
          name,
          schedule,
          minVersion,
          category: nextCategory,
          color: nextColor,
          icon: nextIcon,
          reminder,
        });
        if (!pushPromptDismissed) {
          setShowPushPrompt(true);
        }
      }
      setDialogOpen(false);
      setEditingHabit(null);
    } catch (error) {
      setDialogError(error?.message || "Something went wrong");
    }
  }

  async function handleOnboardingCreate({ name, schedule, minVersion }) {
    setErr("");
    try {
      await createHabitMutation.mutateAsync({ name, schedule, minVersion });
      if (!pushPromptDismissed) {
        setShowPushPrompt(true);
      }
    } catch (error) {
      setErr(error?.message || "Something went wrong");
    }
  }

  async function handleQuickAdd(name) {
    setErr("");
    await createHabitMutation.mutateAsync({
      name,
      schedule: { type: "daily" },
    });
    if (!pushPromptDismissed) {
      setShowPushPrompt(true);
    }
  }

  async function handleArchiveHabit(habit) {
    setErr("");
    try {
      await updateHabitMutation.mutateAsync({
        id: habit._id,
        archived: true,
      });
      toast.success(`Archived "${habit.name}"`);
    } catch (error) {
      setErr(error?.message || "Failed to archive habit");
    }
  }

  async function handleRestoreHabit(habit) {
    setErr("");
    try {
      await updateHabitMutation.mutateAsync({
        id: habit._id,
        archived: false,
      });
      toast.success(`Restored "${habit.name}"`);
    } catch (error) {
      setErr(error?.message || "Failed to restore habit");
    }
  }

  async function handleDelete(id) {
    setErr("");
    try {
      await deleteHabitMutation.mutateAsync(id);
    } catch (error) {
      setErr(error?.message || "Something went wrong");
    }
  }

  function handleToggleComplete(item) {
    setErr("");
    const isCheckedOrSkipped = Boolean(item.doneToday || item.skippedToday);
    checkInMutation.mutate({
      habitId: item._id,
      dateKey: todayDateKey,
      completed: !isCheckedOrSkipped,
      status: "done",
    });
  }

  function handleSkipHabit(item) {
    setErr("");
    checkInMutation.mutate({
      habitId: item._id,
      dateKey: todayDateKey,
      completed: true,
      status: "skipped",
    });
  }

  function handleOpenNote(item) {
    setNoteError("");
    setNoteHabit(item);
  }

  async function handleNoteSubmit({ status, note }) {
    if (!noteHabit) return;
    setNoteError("");
    try {
      await checkInMutation.mutateAsync({
        habitId: noteHabit._id,
        dateKey: todayDateKey,
        completed: true,
        status,
        note,
      });
      setNoteHabit(null);
    } catch (error) {
      setNoteError(error?.message || "Failed to save note");
    }
  }

  function handleNext() {
    if (pagination.currentPage < pagination.totalPages) {
      setPage((prev) => prev + 1);
    }
  }

  function handlePrev() {
    if (pagination.currentPage > 1) {
      setPage((prev) => prev - 1);
    }
  }

  const selectedHabit = habits.find((h) => h._id === selectedHabitId);
  const inspectedHabit =
    !showArchived && habits.length > 0
      ? habits.find((h) => h._id === inspectedHabitId) || null
      : null;
  const showDesktopInspector = !loading && !showArchived && habits.length > 0;

  return (
    <m.div
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="w-full font-sans text-ink"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Main Left / Master Panel */}
        <div
          className={`${
            showDesktopInspector ? "lg:col-span-7" : "lg:col-span-12"
          } space-y-5 min-w-0`}
        >
          {/* Top Hero & Filter Controls */}
          <div className="hf-glass-card rounded-3xl p-4 sm:p-6 space-y-5">
            <PageHero
              eyebrow={`Daily Focus · ${formatDateKeyLabel(todayDateKey)}`}
              title="Today's Habits"
              subtitle={
                showArchived
                  ? "Review archived habits or restore them to your active routine"
                  : `${done.length} of ${scheduledTodayTotal} completed (${progressPct}%) · Past days locked`
              }
              rightSlot={
                <div className="flex flex-wrap items-center gap-2">
                  {!showArchived && (
                    <div
                      role="group"
                      aria-label="View mode"
                      className="inline-flex rounded-xl p-1 hf-nested-card"
                    >
                      <button
                        type="button"
                        aria-pressed={viewMode === "list"}
                        onClick={() => setViewMode("list")}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          viewMode === "list"
                            ? "bg-accent text-accent-ink"
                            : "text-ink-muted hover:text-ink"
                        }`}
                      >
                        <FontAwesomeIcon icon={faList} className="w-3 h-3" aria-hidden="true" />
                        <span>List</span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={viewMode === "card"}
                        onClick={() => setViewMode("card")}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          viewMode === "card"
                            ? "bg-accent text-accent-ink"
                            : "text-ink-muted hover:text-ink"
                        }`}
                      >
                        <FontAwesomeIcon icon={faBorderAll} className="w-3 h-3" aria-hidden="true" />
                        <span>Cards</span>
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={openCreateDialog}
                    className="hf-btn-lively min-h-[44px] px-4 sm:px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-ink font-bold text-xs sm:text-sm rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <FontAwesomeIcon icon={faPlus} className="w-4 h-4" aria-hidden="true" />
                    <span>Add New Habit</span>
                  </button>
                </div>
              }
            />

            {/* Daily Progress Bar */}
            {!showArchived && scheduledTodayTotal > 0 && (
              <div
                role="progressbar"
                aria-label="Daily completion progress"
                aria-valuenow={progressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="w-full h-2.5 rounded-full overflow-hidden hf-nested-card"
              >
                <div
                  className="h-full rounded-full transition-all duration-300 bg-accent"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}

            {/* Controls Bar: Search, Category, Sort, Archived Toggle */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5 pt-2 border-t border-border-subtle">
              <div className="relative flex items-center">
                <div className="absolute left-3.5 pointer-events-none">
                  <SearchIcon />
                </div>
                <input
                  type="text"
                  aria-label="Search habits"
                  placeholder="Search habits..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-line text-xs text-ink placeholder:text-ink-subtle hf-nested-card focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-transparent transition-colors"
                />
              </div>

              <div>
                <select
                  aria-label="Filter by category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setPage(1);
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-line text-xs hf-nested-card focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-transparent transition-colors text-ink"
                >
                  <option value="">All Categories</option>
                  {HABIT_CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Select
                  value={sortBy}
                  onValueChange={(value) => {
                    setSortBy(value);
                    setPage(1);
                  }}
                >
                  <SelectTrigger aria-label="Sort by">
                    <SelectValue placeholder="Sort by" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="createdAt">Sort by Creation Date</SelectItem>
                    <SelectItem value="name">Sort by Name</SelectItem>
                    <SelectItem value="streak">Sort by Streak</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Select
                  value={sortOrder}
                  onValueChange={(value) => {
                    setSortOrder(value);
                    setPage(1);
                  }}
                >
                  <SelectTrigger aria-label="Sort order">
                    <SelectValue placeholder="Sort order" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="asc">Ascending Order</SelectItem>
                    <SelectItem value="desc">Descending Order</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex rounded-xl border border-line hf-nested-card p-1 gap-1 min-h-[44px]">
                <button
                  type="button"
                  aria-pressed={!showArchived}
                  onClick={() => {
                    setShowArchived(false);
                    setPage(1);
                  }}
                  className={`flex-1 min-h-[34px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    !showArchived
                      ? "bg-surface text-ink shadow-sm"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Active
                </button>
                <button
                  type="button"
                  aria-pressed={showArchived}
                  onClick={() => {
                    setShowArchived(true);
                    setPage(1);
                  }}
                  className={`flex-1 min-h-[34px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    showArchived
                      ? "bg-surface text-ink shadow-sm"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Archived
                </button>
              </div>
            </div>
          </div>

          {/* Global Error Alert */}
          <AnimatePresence>
            {displayErr && (
              <m.div
                role="alert"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="p-4 rounded-2xl bg-danger-soft border border-danger-line text-danger text-xs font-medium text-center shadow-sm"
              >
                {displayErr}
              </m.div>
            )}
          </AnimatePresence>

          {/* Loading Skeleton */}
          {loading && (
            <div
              className="grid grid-cols-1 md:grid-cols-2 gap-4"
              role="status"
              aria-label="Fetching your habits"
            >
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          )}

          {/* Onboarding, Comeback Banner, or Filter/Archived Empty State */}
          {!loading && !showArchived && habits.length > 0 && (
            <ComebackBanner habits={habits} />
          )}

          {!loading && habits.length === 0 && !debouncedSearch && !category && !showArchived && (
            <OnboardingFlow
              onCreateHabit={handleOnboardingCreate}
              onOpenCustomDialog={openCreateDialog}
              isSubmitting={createHabitMutation.isPending}
            />
          )}

          {!loading && habits.length === 0 && showArchived && (
            <EmptyState
              title="No archived habits"
              description="Habits you archive will appear here with their full streak and completion history."
              actionLabel="Back to Active Habits"
              onAction={() => setShowArchived(false)}
              className="max-w-lg mx-auto my-8"
            />
          )}

          {!loading && habits.length === 0 && !showArchived && (debouncedSearch || category) && (
            <EmptyState
              icon={
                <FontAwesomeIcon icon={faPlus} className="w-5 h-5" aria-hidden="true" />
              }
              title="No habits found"
              description="You don't have any habits registered matching your criteria. Click below to add one!"
              actionLabel="Add Your First Habit"
              onAction={openCreateDialog}
              className="max-w-lg mx-auto my-8"
            />
          )}

          {/* Contextual Push Permission Prompt */}
          <PushPermissionPrompt
            open={showPushPrompt}
            onDismiss={() => {
              setShowPushPrompt(false);
              setPushPromptDismissed(true);
            }}
            onSubscribed={() => {
              setShowPushPrompt(false);
              setPushPromptDismissed(true);
            }}
          />

          {/* Today View (Active) */}
          {!loading && habits.length > 0 && !showArchived && (
            <div className="hf-glass-card rounded-3xl p-4 sm:p-6">
              <TodayView
                habits={habits}
                todayDateKey={todayDateKey}
                onQuickAdd={handleQuickAdd}
                isQuickAdding={createHabitMutation.isPending}
                selectedHabitId={inspectedHabit?._id || null}
                viewMode={viewMode}
                completionsByHabitDate={completionsByHabitDate}
                onInspectHabit={(id) => setInspectedHabitId(id)}
                onSelectHabit={(id) => {
                  setInspectedHabitId(id);
                  setSelectedHabitId(selectedHabitId === id ? null : id);
                }}
                onEditHabit={openEditDialog}
                onArchiveHabit={handleArchiveHabit}
                onDeleteHabit={handleDelete}
                onToggleComplete={handleToggleComplete}
                onSkipHabit={handleSkipHabit}
                onOpenNote={handleOpenNote}
              />
            </div>
          )}

          {/* Archived View */}
          {!loading && habits.length > 0 && showArchived && (
            <section
              aria-labelledby="archived-habits-heading"
              className="hf-glass-card rounded-3xl p-4 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2
                  id="archived-habits-heading"
                  className="text-sm font-extrabold uppercase tracking-wider text-ink-muted"
                >
                  Archived habits
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold hf-nested-card text-ink-muted">
                  {habits.length}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {habits.map((item) => {
                  const colorLabel = getColorLabel(item.color);
                  return (
                    <article
                      key={item._id}
                      style={
                        item.color
                          ? { borderTopColor: item.color, borderTopWidth: "3px" }
                          : undefined
                      }
                      className="hf-nested-card rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide text-ink-muted bg-surface border border-line">
                            {formatScheduleLabel(item.schedule)}
                          </span>
                          {(item.category || colorLabel) && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-ink-muted bg-surface border border-line">
                              {item.color && (
                                <span
                                  aria-hidden="true"
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: item.color }}
                                />
                              )}
                              <CategoryIcon
                                icon={item.icon}
                                category={item.category || "Other"}
                                className="w-3 h-3 shrink-0"
                              />
                              <span>{item.category || colorLabel}</span>
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-ink line-clamp-1">
                          {item.name}
                        </h3>
                        <p className="text-xs font-semibold text-ink-subtle">
                          {formatStreakText(item)} (Best: {item.bestStreak ?? 0})
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRestoreHabit(item)}
                          aria-label={`Restore ${item.name}`}
                          className="hf-btn-lively flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-ink font-bold text-xs transition-colors cursor-pointer"
                        >
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item._id)}
                          aria-label={`Delete ${item.name}`}
                          className="hf-btn-lively min-h-[44px] py-2.5 px-4 rounded-xl border border-line bg-surface hover:bg-danger-soft hover:text-danger hover:border-danger-line text-ink-muted font-semibold text-xs transition-colors cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Pagination Bar */}
          {!loading && habits.length > 0 && pagination.totalPages > 1 && (
            <div className="hf-glass-card rounded-2xl p-4 flex items-center justify-between text-xs text-ink-muted">
              <button
                type="button"
                onClick={handlePrev}
                disabled={pagination.currentPage <= 1}
                className="hf-btn-lively min-h-[36px] px-3 py-2 rounded-xl border border-line hover:bg-surface-muted disabled:opacity-40 transition-colors flex items-center gap-1 font-semibold cursor-pointer"
              >
                <ChevronLeftIcon />
                <span>Previous</span>
              </button>

              <span className="font-semibold text-ink">
                Page {pagination.currentPage} of {pagination.totalPages}
              </span>

              <button
                type="button"
                onClick={handleNext}
                disabled={pagination.currentPage >= pagination.totalPages}
                className="hf-btn-lively min-h-[36px] px-3 py-2 rounded-xl border border-line hover:bg-surface-muted disabled:opacity-40 transition-colors flex items-center gap-1 font-semibold cursor-pointer"
              >
                <span>Next</span>
                <ChevronRightIcon />
              </button>
            </div>
          )}
        </div>

        {/* Desktop Right Master-Detail Panel */}
        {showDesktopInspector && (
          <DesktopHabitInspector
            habit={inspectedHabit}
            todayDateKey={todayDateKey}
            scheduledTodayTotal={scheduledTodayTotal}
            doneCount={done.length}
            progressPct={progressPct}
            totalHabits={habits.length}
            onOpenFullDetail={(id) => setSelectedHabitId(id)}
          />
        )}
      </div>

      {/* Create / Edit Habit Radix Dialog */}
      <HabitFormDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) {
            setEditingHabit(null);
            setDialogError("");
          }
        }}
        habit={editingHabit}
        onSubmit={handleDialogSubmit}
        isSubmitting={
          createHabitMutation.isPending || updateHabitMutation.isPending
        }
        serverError={dialogError}
      />

      {/* Selected Habit Detail Radix Dialog */}
      {selectedHabit && (
        <Suspense fallback={<SkeletonCard />}>
          <HabitDetail
            habit={selectedHabit}
            onClose={() => setSelectedHabitId(null)}
          />
        </Suspense>
      )}

      {/* Today Check-in Note Radix Dialog */}
      <NoteDialog
        open={Boolean(noteHabit)}
        onOpenChange={(open) => {
          if (!open) {
            setNoteHabit(null);
            setNoteError("");
          }
        }}
        habitName={noteHabit?.name || ""}
        dateKey={todayDateKey}
        initialStatus={noteHabit?.skippedToday ? "skipped" : "done"}
        initialNote={noteHabit?.todayNote || ""}
        canSkip={noteHabit ? canSkipHabit(noteHabit) : false}
        onSubmit={handleNoteSubmit}
        isSubmitting={checkInMutation.isPending}
        serverError={noteError}
      />
    </m.div>
  );
};

export default Dashboard;
