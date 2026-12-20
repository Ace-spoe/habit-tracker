import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCheck,
  faChevronLeft,
  faChevronRight,
  faForward,
  faLock,
  faNoteSticky,
  faRotateLeft,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import EmptyState from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import CategoryIcon from "../features/habits/CategoryIcon";
import { HABIT_CATEGORIES } from "../features/habits/categoryConstants";
import NoteDialog from "../features/habits/NoteDialog";
import {
  canSkipHabit,
  formatScheduleLabel,
  getEffectiveSchedule,
} from "../features/habits/scheduleUtils";
import { useAuth } from "../context/AuthContext";
import { useCompletionsRange } from "../hooks/useActivity";
import { useCheckInHabit, useHabits } from "../hooks/useHabits";
import {
  addDaysToDateKey,
  formatDateKeyLabel,
  formatUtcDateToKey,
  getIsoWeekdayFromDateKey,
  getMonthGrid,
  getMonthRange,
  getTodayDateKey,
  isWithinBackdateWindow,
  parseDateKeyParts,
} from "../lib/dateKey";

const MODES = [
  { id: "month", label: "Month" },
  { id: "week", label: "Week" },
  { id: "day", label: "Day" },
  { id: "agenda", label: "Agenda" },
];

const WEEKDAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const INSPECTOR_PAGE_SIZE = 5;

function formatShortDayHeader(dateKey) {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) return dateKey;
  const dt = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(dt);
}

function formatRangeTitle(fromKey, toKey) {
  const fromParts = parseDateKeyParts(fromKey);
  const toParts = parseDateKeyParts(toKey);
  if (!fromParts || !toParts) return `${fromKey} – ${toKey}`;
  const fromDt = new Date(Date.UTC(fromParts.year, fromParts.month - 1, fromParts.day, 12, 0, 0));
  const toDt = new Date(Date.UTC(toParts.year, toParts.month - 1, toParts.day, 12, 0, 0));
  const fromStr = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  }).format(fromDt);
  const toStr = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(toDt);
  return `${fromStr} – ${toStr}`;
}

function shiftMonthDateKey(dateKey, deltaMonths) {
  const parts = parseDateKeyParts(dateKey) || { year: 2026, month: 1, day: 1 };
  const dt = new Date(Date.UTC(parts.year, parts.month - 1 + deltaMonths, 1, 12, 0, 0));
  return formatUtcDateToKey(dt);
}

function isHabitScheduledOnDate(habit, dateKey) {
  if (habit?.startDate && typeof habit.startDate === "string" && habit.startDate > dateKey) {
    return false;
  }
  const schedule = getEffectiveSchedule(habit);
  if (schedule.type === "weekdays") {
    const weekday = getIsoWeekdayFromDateKey(dateKey);
    return Array.isArray(schedule.days) && schedule.days.includes(weekday);
  }
  return true;
}

function getDayHabitStatus({ habit, dateKey, todayDateKey, completion }) {
  const started = !(
    habit?.startDate &&
    typeof habit.startDate === "string" &&
    habit.startDate > dateKey
  );
  const schedule = getEffectiveSchedule(habit);
  const isFixedSchedule = schedule.type === "daily" || schedule.type === "weekdays";
  const scheduled = isHabitScheduledOnDate(habit, dateKey);

  if (completion?.status === "done") {
    return {
      key: "done",
      label: "Done",
      tone: "done",
      scheduled,
      started,
    };
  }
  if (completion?.status === "skipped") {
    return {
      key: "skipped",
      label: "Skipped",
      tone: "skipped",
      scheduled,
      started,
    };
  }
  if (!started || !scheduled) {
    return {
      key: "not-scheduled",
      label: "Not scheduled",
      tone: "muted",
      scheduled: false,
      started,
    };
  }
  if (dateKey < todayDateKey) {
    if (!isFixedSchedule) {
      return {
        key: "not-scheduled",
        label: "Not scheduled",
        tone: "muted",
        scheduled: false,
        started,
      };
    }
    return {
      key: "missed",
      label: "Missed",
      tone: "missed",
      scheduled: true,
      started,
    };
  }
  if (dateKey === todayDateKey) {
    return {
      key: "due",
      label: "Due today",
      tone: "due",
      scheduled: true,
      started,
    };
  }
  return {
    key: "upcoming",
    label: isFixedSchedule ? "Scheduled" : "Not scheduled",
    tone: "muted",
    scheduled: isFixedSchedule,
    started,
  };
}

function StatusBadge({ status }) {
  if (status.tone === "done") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-accent-soft text-accent-soft-ink border border-accent-line">
        <FontAwesomeIcon icon={faCheck} aria-hidden="true" className="w-2.5 h-2.5" />
        <span>{status.label}</span>
      </span>
    );
  }
  if (status.tone === "skipped") {
    return (
      <span
        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
        style={{
          backgroundColor: "var(--hf-skip-bg)",
          color: "var(--hf-skip-text)",
        }}
      >
        <FontAwesomeIcon icon={faForward} aria-hidden="true" className="w-2.5 h-2.5" />
        <span>{status.label}</span>
      </span>
    );
  }
  if (status.tone === "missed") {
    return (
      <span
        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-danger-line"
        style={{
          backgroundColor: "var(--hf-danger-bg)",
          color: "var(--hf-danger)",
        }}
      >
        <FontAwesomeIcon icon={faXmark} aria-hidden="true" className="w-2.5 h-2.5" />
        <span>{status.label}</span>
      </span>
    );
  }
  if (status.tone === "due") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-warning-soft text-warning border border-warning-line">
        <span>{status.label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-surface-muted text-ink-muted border border-border-subtle">
      {status.label}
    </span>
  );
}

export default function Calendar() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const todayDateKey = getTodayDateKey(user?.timezone);

  const [mode, setMode] = useState("month");
  const [anchorDateKey, setAnchorDateKey] = useState(null);
  const [selectedDateKey, setSelectedDateKey] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [noteState, setNoteState] = useState(null);
  const [noteError, setNoteError] = useState("");
  const [inspectorPage, setInspectorPage] = useState(1);

  const activeAnchor = anchorDateKey || todayDateKey;
  const activeSelected = selectedDateKey || todayDateKey;

  const anchorParts = useMemo(
    () =>
      parseDateKeyParts(activeAnchor) || {
        year: new Date().getUTCFullYear(),
        month: new Date().getUTCMonth() + 1,
        day: new Date().getUTCDate(),
      },
    [activeAnchor]
  );

  const monthGrid = useMemo(
    () => getMonthGrid(anchorParts.year, anchorParts.month),
    [anchorParts.year, anchorParts.month]
  );

  const weekDays = useMemo(() => {
    const weekday = getIsoWeekdayFromDateKey(activeAnchor);
    const mondayKey = addDaysToDateKey(activeAnchor, -(weekday - 1));
    return Array.from({ length: 7 }, (_, idx) => addDaysToDateKey(mondayKey, idx));
  }, [activeAnchor]);

  const agendaDays = useMemo(() => {
    return Array.from({ length: 14 }, (_, idx) => addDaysToDateKey(activeAnchor, idx));
  }, [activeAnchor]);

  const { from: rangeFrom, to: rangeTo } = useMemo(() => {
    if (mode === "month") {
      return getMonthRange(anchorParts.year, anchorParts.month);
    }
    if (mode === "week") {
      return { from: weekDays[0], to: weekDays[6] };
    }
    if (mode === "day") {
      return { from: activeSelected, to: activeSelected };
    }
    return { from: agendaDays[0], to: agendaDays[agendaDays.length - 1] };
  }, [mode, anchorParts.year, anchorParts.month, weekDays, activeSelected, agendaDays]);

  const periodTitle = useMemo(() => {
    if (mode === "month") return monthGrid.monthLabel;
    if (mode === "week") return formatRangeTitle(weekDays[0], weekDays[6]);
    if (mode === "day") return formatDateKeyLabel(activeSelected);
    return formatRangeTitle(agendaDays[0], agendaDays[agendaDays.length - 1]);
  }, [mode, monthGrid.monthLabel, weekDays, activeSelected, agendaDays]);

  const {
    data: habitsResponse,
    isLoading: habitsLoading,
    error: habitsError,
  } = useHabits({
    archived: "false",
    limit: 100,
    ...(categoryFilter ? { category: categoryFilter } : {}),
  });

  const {
    data: completionsResponse,
    isLoading: completionsLoading,
    error: completionsError,
  } = useCompletionsRange(rangeFrom, rangeTo);

  const checkInMutation = useCheckInHabit();

  const habits = useMemo(() => {
    const list = habitsResponse?.data || [];
    if (!categoryFilter) return list;
    return list.filter((h) => h.category === categoryFilter);
  }, [habitsResponse, categoryFilter]);

  const completionsByDateAndHabit = useMemo(() => {
    const dateMap = new Map();
    for (const item of completionsResponse?.data || []) {
      if (!item?.dateKey || !item?.habitId) continue;
      const dKey = item.dateKey;
      const hId = String(item.habitId);
      let hMap = dateMap.get(dKey);
      if (!hMap) {
        hMap = new Map();
        dateMap.set(dKey, hMap);
      }
      hMap.set(hId, item);
    }
    return dateMap;
  }, [completionsResponse]);

  const isSelectedToday = isWithinBackdateWindow(activeSelected, todayDateKey, 0);
  const isSelectedPast = activeSelected < todayDateKey;

  const isViewingCurrentPeriod = useMemo(() => {
    const todayParts = parseDateKeyParts(todayDateKey);
    if (mode === "month") {
      return (
        Boolean(todayParts) &&
        anchorParts.year === todayParts.year &&
        anchorParts.month === todayParts.month &&
        activeSelected === todayDateKey
      );
    }
    if (mode === "week") {
      return weekDays.includes(todayDateKey) && activeSelected === todayDateKey;
    }
    if (mode === "day") {
      return activeSelected === todayDateKey;
    }
    return activeAnchor === todayDateKey && activeSelected === todayDateKey;
  }, [mode, todayDateKey, anchorParts.year, anchorParts.month, activeSelected, weekDays, activeAnchor]);

  function handleNavigate(direction) {
    if (mode === "month") {
      const next = shiftMonthDateKey(activeAnchor, direction);
      setAnchorDateKey(next);
      setSelectedDateKey(next);
    } else if (mode === "week") {
      const next = addDaysToDateKey(activeAnchor, direction * 7);
      setAnchorDateKey(next);
      setSelectedDateKey(next);
    } else if (mode === "day") {
      const next = addDaysToDateKey(activeSelected, direction);
      setAnchorDateKey(next);
      setSelectedDateKey(next);
    } else {
      const next = addDaysToDateKey(activeAnchor, direction * 14);
      setAnchorDateKey(next);
      setSelectedDateKey(next);
    }
  }

  function handleJumpToday() {
    setAnchorDateKey(todayDateKey);
    setSelectedDateKey(todayDateKey);
    setInspectorPage(1);
  }

  function handleSelectDay(dateKey) {
    setSelectedDateKey(dateKey);
    setInspectorPage(1);
    if (mode === "day") {
      setAnchorDateKey(dateKey);
    }
  }

  function handleTodayCheckIn(habit, completion) {
    if (!isSelectedToday) return;
    const isCheckedOrSkipped =
      completion?.status === "done" || completion?.status === "skipped";
    checkInMutation.mutate({
      habitId: habit._id,
      dateKey: activeSelected,
      completed: !isCheckedOrSkipped,
      status: "done",
    });
  }

  function handleTodaySkip(habit) {
    if (!isSelectedToday) return;
    checkInMutation.mutate({
      habitId: habit._id,
      dateKey: activeSelected,
      completed: true,
      status: "skipped",
    });
  }

  async function handleNoteSubmit({ status, note }) {
    if (!noteState || !isSelectedToday) return;
    setNoteError("");
    try {
      await checkInMutation.mutateAsync({
        habitId: noteState.habit._id,
        dateKey: activeSelected,
        completed: true,
        status,
        note,
      });
      setNoteState(null);
    } catch (error) {
      setNoteError(error?.message || "Failed to save note");
    }
  }

  const isLoading = habitsLoading;
  const displayError = habitsError?.message || completionsError?.message || "";

  const selectedDateCompletions =
    completionsByDateAndHabit.get(activeSelected) || new Map();

  function renderDayInspectorCard(habit) {
    const completion = selectedDateCompletions.get(String(habit._id)) || null;
    const status = getDayHabitStatus({
      habit,
      dateKey: activeSelected,
      todayDateKey,
      completion,
    });
    const isDone = completion?.status === "done";
    const isSkipped = completion?.status === "skipped";
    const skipAllowed = canSkipHabit(habit);

    return (
      <li
        key={habit._id}
        className="p-3.5 rounded-2xl hf-nested-card space-y-2.5"
        style={{
          borderLeft: `4px solid ${habit.color || "var(--hf-accent-text)"}`,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-accent-soft text-accent-soft-ink flex items-center justify-center shrink-0">
              <CategoryIcon
                category={habit.category || "Other"}
                icon={habit.icon}
                className="w-3.5 h-3.5"
              />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink truncate">
                {habit.name}
              </p>
              <p className="text-[11px] text-ink-muted truncate">
                {formatScheduleLabel(habit.schedule)}
                {habit.minVersion ? ` · Min: ${habit.minVersion}` : ""}
              </p>
            </div>
          </div>
          <div className="shrink-0">
            <StatusBadge status={status} />
          </div>
        </div>

        {completion?.note && (
          <p className="text-xs text-ink-muted bg-surface/60 rounded-xl px-3 py-2 border border-border-subtle">
            {completion.note}
          </p>
        )}

        {isSelectedToday && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <button
              type="button"
              disabled={checkInMutation.isPending}
              onClick={() => handleTodayCheckIn(habit, completion)}
              className={`hf-btn-lively min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                isDone || isSkipped
                  ? "bg-accent-soft text-accent-soft-ink border border-accent-line"
                  : "bg-accent hover:bg-accent-hover text-accent-ink"
              }`}
            >
              <FontAwesomeIcon
                icon={isDone || isSkipped ? faRotateLeft : faCheck}
                aria-hidden="true"
                className="w-3 h-3"
              />
              <span>
                {isDone
                  ? "Done (Undo)"
                  : isSkipped
                  ? "Skipped (Undo)"
                  : "Mark Done"}
              </span>
            </button>

            {skipAllowed && !isSkipped && (
              <button
                type="button"
                disabled={checkInMutation.isPending}
                onClick={() => handleTodaySkip(habit)}
                className="hf-btn-lively min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-warning-line bg-warning-soft text-warning inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <FontAwesomeIcon icon={faForward} aria-hidden="true" className="w-3 h-3" />
                <span>Skip</span>
              </button>
            )}

            <button
              type="button"
              disabled={checkInMutation.isPending}
              onClick={() => {
                setNoteError("");
                setNoteState({
                  habit,
                  status: completion?.status || "done",
                  note: completion?.note || "",
                });
              }}
              className="hf-btn-lively min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-line bg-surface hover:bg-surface-muted text-ink inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <FontAwesomeIcon icon={faNoteSticky} aria-hidden="true" className="w-3 h-3" />
              <span>{completion?.note ? "Edit Note" : "Add Note"}</span>
            </button>
          </div>
        )}
      </li>
    );
  }

  return (
    <div className="w-full font-sans text-ink">
      <div className="max-w-5xl mx-auto w-full space-y-4">
        {/* Hero & Controls */}
        <section className="rounded-3xl p-4 sm:p-5 hf-glass-card">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-xs font-medium uppercase tracking-wider text-accent-text mb-1">
                Schedule &amp; History
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                  {periodTitle}
                </h1>
                <div
                  role="group"
                  aria-label="Period navigation"
                  className="inline-flex items-center rounded-xl hf-nested-card border border-line overflow-hidden shrink-0"
                >
                  <button
                    type="button"
                    aria-label="Previous"
                    onClick={() => handleNavigate(-1)}
                    className="hf-btn-lively min-w-[40px] min-h-[40px] px-2.5 text-ink-muted hover:text-ink hover:bg-surface-muted/60 inline-flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <FontAwesomeIcon icon={faChevronLeft} aria-hidden="true" className="w-3.5 h-3.5" />
                  </button>
                  <span aria-hidden="true" className="w-px h-5 bg-border-subtle" />
                  <button
                    type="button"
                    aria-label="Next"
                    onClick={() => handleNavigate(1)}
                    className="hf-btn-lively min-w-[40px] min-h-[40px] px-2.5 text-ink-muted hover:text-ink hover:bg-surface-muted/60 inline-flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <FontAwesomeIcon icon={faChevronRight} aria-hidden="true" className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleJumpToday}
                  disabled={isViewingCurrentPeriod}
                  className={`min-h-[40px] px-3.5 rounded-full text-xs font-semibold transition-colors inline-flex items-center gap-1.5 shrink-0 ${
                    isViewingCurrentPeriod
                      ? "hf-nested-card text-ink-subtle opacity-60 cursor-default"
                      : "hf-btn-lively bg-accent-soft text-accent-soft-ink border border-accent-line hover:bg-accent hover:text-accent-ink cursor-pointer"
                  }`}
                >
                  Jump to Today
                </button>
              </div>
              <p className="text-xs sm:text-sm text-ink-muted mt-1">
                Inspect scheduled habits across Month, Week, Day, and Agenda
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {completionsLoading && (
                <span className="text-[11px] font-medium text-ink-muted shrink-0">
                  Syncing...
                </span>
              )}
              <div
                role="group"
                aria-label="Calendar view mode"
                className="inline-flex flex-wrap rounded-xl p-1 hf-nested-card text-xs font-medium gap-1 shrink-0 max-w-full"
              >
                {MODES.map((m) => {
                  const active = mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setMode(m.id);
                        if (m.id === "day") {
                          setAnchorDateKey(activeSelected);
                        }
                      }}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? "bg-accent text-accent-ink shadow-sm"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              <div className="min-w-[160px]">
                <select
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setInspectorPage(1);
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl hf-nested-card text-xs font-medium text-ink focus:outline-none focus:ring-2 focus:ring-focus-ring"
                >
                  <option value="">All Categories</option>
                  {HABIT_CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </section>

        {displayError && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-danger-soft border border-danger-line text-danger text-xs font-medium text-center"
          >
            {displayError}
          </div>
        )}

        {isLoading && (
          <div
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
            role="status"
            aria-label="Loading calendar"
          >
            <SkeletonCard />
            <SkeletonCard />
          </div>
        )}

        {!isLoading && !displayError && habits.length === 0 && (
          <EmptyState
            title="No habits scheduled"
            description={
              categoryFilter
                ? `No active habits in ${categoryFilter}. Try clearing the category filter or creating a habit.`
                : "Create your first habit on the Today dashboard to start seeing your schedule and history here."
            }
            actionLabel={categoryFilter ? "Clear Filter" : "Go to Today"}
            onAction={() =>
              categoryFilter ? setCategoryFilter("") : navigate("/dashboard")
            }
          />
        )}

        {!isLoading && !displayError && habits.length > 0 && (
          <div
            className={
              mode === "day"
                ? "space-y-4"
                : "grid grid-cols-1 xl:grid-cols-12 gap-4 items-start"
            }
          >
            {/* Primary Calendar View */}
            {mode !== "day" && (
              <section
                aria-label={`${mode} calendar view`}
                className="xl:col-span-8 rounded-3xl hf-glass-card overflow-hidden"
              >
                {mode === "month" && (
                  <div>
                    <div className="grid grid-cols-7 text-xs font-medium text-center py-2.5 border-b border-border-subtle text-ink-muted">
                      {WEEKDAY_HEADERS.map((wd) => (
                        <div key={wd}>{wd}</div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7">
                      {monthGrid.cells.map((cell, idx) => {
                        if (!cell) {
                          return (
                            <div
                              key={`empty-${idx}`}
                              className="min-h-[56px] sm:min-h-[88px] border-r border-b border-border-subtle/70"
                            />
                          );
                        }

                        const { dateKey, dayNumber } = cell;
                        const isTodayCell = dateKey === todayDateKey;
                        const isSelectedCell = dateKey === activeSelected;
                        const dayCompMap =
                          completionsByDateAndHabit.get(dateKey) || new Map();

                        const dayItems = habits
                          .map((h) => ({
                            habit: h,
                            completion: dayCompMap.get(String(h._id)) || null,
                            status: getDayHabitStatus({
                              habit: h,
                              dateKey,
                              todayDateKey,
                              completion: dayCompMap.get(String(h._id)) || null,
                            }),
                          }))
                          .filter(
                            (entry) =>
                              entry.status.scheduled ||
                              entry.status.key === "done" ||
                              entry.status.key === "skipped"
                          );

                        const doneCount = dayItems.filter(
                          (e) => e.status.key === "done"
                        ).length;

                        return (
                          <button
                            key={dateKey}
                            type="button"
                            aria-pressed={isSelectedCell}
                            aria-label={`${formatDateKeyLabel(dateKey)}${
                              isTodayCell ? " (Today)" : ""
                            }, ${doneCount} of ${dayItems.length} done`}
                            onClick={() => handleSelectDay(dateKey)}
                            className={`min-w-0 min-h-[56px] sm:min-h-[88px] p-1 sm:p-2 text-left flex flex-col gap-1 border-r border-b border-border-subtle/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
                              isSelectedCell ? "bg-accent-soft" : "hover:bg-surface-muted/40"
                            }`}
                          >
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${
                                isTodayCell
                                  ? "bg-accent text-accent-ink"
                                  : "text-ink"
                              }`}
                            >
                              {dayNumber}
                            </span>

                            {/* Desktop: compact habit chips */}
                            <div className="hidden sm:flex flex-col gap-1 w-full min-w-0">
                              {dayItems.slice(0, 2).map(({ habit, status }) => (
                                <span
                                  key={habit._id}
                                  className="px-1.5 py-0.5 rounded text-[11px] truncate font-medium flex items-center gap-1"
                                  style={
                                    status.tone === "done"
                                      ? {
                                          backgroundColor: "var(--hf-accent-soft)",
                                          color: "var(--hf-accent-soft-ink)",
                                        }
                                      : status.tone === "skipped"
                                      ? {
                                          backgroundColor: "var(--hf-skip-bg)",
                                          color: "var(--hf-skip-text)",
                                        }
                                      : status.tone === "missed"
                                      ? {
                                          backgroundColor: "var(--hf-danger-bg)",
                                          color: "var(--hf-danger)",
                                        }
                                      : {
                                          backgroundColor: "var(--hf-nested)",
                                          color: "var(--hf-ink-muted)",
                                        }
                                  }
                                >
                                  <span aria-hidden="true">
                                    {status.tone === "done"
                                      ? "✓"
                                      : status.tone === "skipped"
                                      ? "»"
                                      : status.tone === "missed"
                                      ? "✕"
                                      : "•"}
                                  </span>
                                  <span className="truncate">{habit.name}</span>
                                </span>
                              ))}
                              {dayItems.length > 2 && (
                                <span className="text-[10px] font-medium text-ink-muted px-1">
                                  +{dayItems.length - 2} more
                                </span>
                              )}
                            </div>

                            {/* Mobile (< 640px): compact completion dots */}
                            <div className="flex sm:hidden flex-wrap items-center gap-1 pt-0.5">
                              {dayItems.slice(0, 4).map(({ habit, status }) => (
                                <span
                                  key={habit._id}
                                  aria-hidden="true"
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{
                                    backgroundColor:
                                      status.tone === "done"
                                        ? "var(--hf-accent-text)"
                                        : status.tone === "skipped"
                                        ? "var(--hf-skip-text)"
                                        : status.tone === "missed"
                                        ? "var(--hf-danger)"
                                        : "var(--hf-ink-muted)",
                                  }}
                                />
                              ))}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {mode === "week" && (
                  <div className="grid grid-cols-1 sm:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-border-subtle">
                    {weekDays.map((dateKey) => {
                      const isTodayCol = dateKey === todayDateKey;
                      const isSelectedCol = dateKey === activeSelected;
                      const dayCompMap =
                        completionsByDateAndHabit.get(dateKey) || new Map();

                      const dayItems = habits
                        .map((h) => ({
                          habit: h,
                          status: getDayHabitStatus({
                            habit: h,
                            dateKey,
                            todayDateKey,
                            completion: dayCompMap.get(String(h._id)) || null,
                          }),
                        }))
                        .filter(
                          (entry) =>
                            entry.status.scheduled ||
                            entry.status.key === "done" ||
                            entry.status.key === "skipped"
                        );

                      return (
                        <div
                          key={dateKey}
                          className={`p-3 space-y-2 sm:min-h-[240px] ${
                            isSelectedCol ? "bg-accent-soft/40" : ""
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectDay(dateKey)}
                            aria-pressed={isSelectedCol}
                            className={`w-full text-left sm:text-center pb-1.5 border-b border-border-subtle text-xs font-semibold cursor-pointer ${
                              isTodayCol ? "text-accent-text" : "text-ink-muted"
                            }`}
                          >
                            {formatShortDayHeader(dateKey)}
                          </button>

                          {dayItems.length === 0 ? (
                            <p className="text-[11px] text-ink-muted">No habits</p>
                          ) : (
                            <ul className="space-y-1.5">
                              {dayItems.map(({ habit, status }) => (
                                <li key={habit._id}>
                                  <button
                                    type="button"
                                    onClick={() => handleSelectDay(dateKey)}
                                    className="w-full text-left p-2 rounded-xl text-xs hf-nested-card space-y-1 cursor-pointer hover:opacity-90"
                                    style={{
                                      borderLeft: `3px solid ${
                                        habit.color || "var(--hf-accent-text)"
                                      }`,
                                    }}
                                  >
                                    <div className="font-medium text-ink truncate">
                                      {habit.name}
                                    </div>
                                    <div className="text-[11px] text-ink-muted">
                                      {status.label}
                                    </div>
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {mode === "agenda" && (
                  <div className="p-4 sm:p-5 space-y-4">
                    {agendaDays.map((dateKey) => {
                      const isTodayRow = dateKey === todayDateKey;
                      const isSelectedRow = dateKey === activeSelected;
                      const dayCompMap =
                        completionsByDateAndHabit.get(dateKey) || new Map();

                      const dayItems = habits
                        .map((h) => ({
                          habit: h,
                          status: getDayHabitStatus({
                            habit: h,
                            dateKey,
                            todayDateKey,
                            completion: dayCompMap.get(String(h._id)) || null,
                          }),
                        }))
                        .filter(
                          (entry) =>
                            entry.status.scheduled ||
                            entry.status.key === "done" ||
                            entry.status.key === "skipped"
                        );

                      return (
                        <div
                          key={dateKey}
                          className={`rounded-2xl p-3 border transition-colors ${
                            isSelectedRow
                              ? "border-accent-line bg-accent-soft/30"
                              : "border-border-subtle"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectDay(dateKey)}
                            aria-pressed={isSelectedRow}
                            className="w-full flex items-center justify-between gap-2 text-left mb-2 cursor-pointer"
                          >
                            <span
                              className={`text-xs font-semibold ${
                                isTodayRow ? "text-accent-text" : "text-ink"
                              }`}
                            >
                              {formatShortDayHeader(dateKey)}
                              {isTodayRow ? " (Today)" : ""}
                            </span>
                            <span className="text-[11px] text-ink-muted">
                              {dayItems.length}{" "}
                              {dayItems.length === 1 ? "habit" : "habits"}
                            </span>
                          </button>

                          {dayItems.length === 0 ? (
                            <p className="text-xs text-ink-muted">
                              Not scheduled
                            </p>
                          ) : (
                            <ul className="space-y-1.5">
                              {dayItems.map(({ habit, status }) => (
                                <li
                                  key={habit._id}
                                  className="p-2.5 rounded-xl hf-nested-card flex items-center justify-between gap-2 text-xs"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <CategoryIcon
                                      category={habit.category || "Other"}
                                      icon={habit.icon}
                                      className="w-3.5 h-3.5 text-accent-text shrink-0"
                                    />
                                    <span className="font-medium text-ink truncate">
                                      {habit.name}
                                    </span>
                                  </div>
                                  <StatusBadge status={status} />
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Day View / Day Inspector Panel */}
            <aside
              aria-label={mode === "day" ? "Day view" : "Day inspector"}
              className={`${
                mode === "day" ? "w-full" : "xl:col-span-4"
              } rounded-3xl p-4 sm:p-5 hf-glass-card space-y-4`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-border-subtle">
                <div>
                  <div className="text-xs font-medium uppercase tracking-wider text-accent-text">
                    {isSelectedToday
                      ? "Today · Live Check-In"
                      : isSelectedPast
                      ? "Read-only history"
                      : "Upcoming schedule"}
                  </div>
                  <h2 className="text-base sm:text-lg font-semibold text-ink mt-0.5">
                    {formatDateKeyLabel(activeSelected)}
                  </h2>
                </div>
                {!isSelectedToday && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold hf-nested-card text-ink-muted">
                    <FontAwesomeIcon icon={faLock} aria-hidden="true" className="w-2.5 h-2.5" />
                    <span>{isSelectedPast ? "Locked" : "Future"}</span>
                  </span>
                )}
              </div>

              {!isSelectedToday && (
                <p className="text-xs text-ink-muted">
                  {isSelectedPast
                    ? "Past days are read-only history. Only today's habits can be checked in or edited."
                    : "Future days are read-only previews of your scheduled habits."}
                </p>
              )}

              {(() => {
                const totalInspectorPages = Math.max(
                  1,
                  Math.ceil(habits.length / INSPECTOR_PAGE_SIZE)
                );
                const safeInspectorPage = Math.min(inspectorPage, totalInspectorPages);
                const startIdx = (safeInspectorPage - 1) * INSPECTOR_PAGE_SIZE;
                const paginatedHabits = habits.slice(
                  startIdx,
                  startIdx + INSPECTOR_PAGE_SIZE
                );

                return (
                  <>
                    <ul className="space-y-2.5">
                      {paginatedHabits.map((habit) => renderDayInspectorCard(habit))}
                    </ul>

                    {totalInspectorPages > 1 && (
                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-border-subtle text-xs">
                        <button
                          type="button"
                          disabled={safeInspectorPage <= 1}
                          onClick={() =>
                            setInspectorPage((prev) => Math.max(1, prev - 1))
                          }
                          className="min-h-[36px] px-3 rounded-xl hf-nested-card text-ink-muted hover:text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
                        >
                          <FontAwesomeIcon icon={faChevronLeft} className="w-3 h-3" aria-hidden="true" />
                          <span>Prev</span>
                        </button>
                        <span className="text-ink-muted font-medium">
                          Page {safeInspectorPage} of {totalInspectorPages}
                        </span>
                        <button
                          type="button"
                          disabled={safeInspectorPage >= totalInspectorPages}
                          onClick={() =>
                            setInspectorPage((prev) =>
                              Math.min(totalInspectorPages, prev + 1)
                            )
                          }
                          className="min-h-[36px] px-3 rounded-xl hf-nested-card text-ink-muted hover:text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
                        >
                          <span>Next</span>
                          <FontAwesomeIcon icon={faChevronRight} className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </>
                );
              })()}
            </aside>
          </div>
        )}

        <NoteDialog
          open={Boolean(noteState)}
          onOpenChange={(open) => {
            if (!open) {
              setNoteState(null);
              setNoteError("");
            }
          }}
          habitName={noteState?.habit?.name || ""}
          dateKey={activeSelected}
          initialStatus={noteState?.status || "done"}
          initialNote={noteState?.note || ""}
          canSkip={noteState?.habit ? canSkipHabit(noteState.habit) : false}
          onSubmit={handleNoteSubmit}
          isSubmitting={checkInMutation.isPending}
          serverError={noteError}
        />
      </div>
    </div>
  );
}
