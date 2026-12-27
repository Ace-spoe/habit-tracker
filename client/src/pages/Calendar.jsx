import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  MessageSquare,
  RotateCcw,
  SkipForward,
} from "lucide-react";
import EmptyState from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import { HF_EASE } from "../components/ui/MotionPrimitives";
import { HABIT_CATEGORIES } from "../features/habits/categoryConstants";
import NoteDialog from "../features/habits/NoteDialog";
import {
  canSkipHabit,
  formatScheduleLabel,
  getEffectiveSchedule,
  isHabitDueToday,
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
const INSPECTOR_CARD_GAP = 10; // space-y-2.5 (10px)
const INSPECTOR_PAGER_HEIGHT = 53; // pt-3 (12) + border-t (1) + min-h-[36px] (36) + buffer (4)
const XL_BREAKPOINT_PX = 1280;

function estimateInspectorCardHeight({ isSelectedToday, hasNote, skipAllowed }) {
  // Base: padding p-3.5 (28) + border (2) + title/meta (~38) = 68px
  let h = 68;
  if (hasNote) {
    // space-y-2.5 (10) + note box (~34)
    h += 44;
  }
  if (isSelectedToday) {
    // space-y-2.5 (10) + single-row buttons (36) + pt-0.5 (2)
    h += skipAllowed ? 48 : 48;
  }
  return h;
}

function paginateByHeight(items, getHeight, maxHeight, gap = INSPECTOR_CARD_GAP) {
  if (!items.length) return [[]];
  const pages = [];
  let current = [];
  let used = 0;

  for (const item of items) {
    const h = getHeight(item);
    const needed = current.length === 0 ? h : gap + h;
    if (current.length > 0 && used + needed > maxHeight) {
      pages.push(current);
      current = [item];
      used = h;
    } else {
      current.push(item);
      used += needed;
    }
  }

  if (current.length > 0) {
    pages.push(current);
  }
  return pages;
}

function formatShortDayHeader(dateKey) {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) return dateKey;
  const dt = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
  }).format(dt);
}

function formatAgendaDayHeader(dateKey) {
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
    return { key: "done", label: "Done", tone: "done", scheduled, started };
  }
  if (completion?.status === "skipped") {
    return { key: "skipped", label: "Skipped", tone: "skipped", scheduled, started };
  }
  if (!started || !scheduled) {
    return { key: "not-scheduled", label: "Not scheduled", tone: "muted", scheduled: false, started };
  }
  if (dateKey < todayDateKey) {
    if (!isFixedSchedule) {
      return { key: "not-scheduled", label: "Not scheduled", tone: "muted", scheduled: false, started };
    }
    return { key: "missed", label: "Missed", tone: "missed", scheduled: true, started };
  }
  if (dateKey === todayDateKey) {
    // Match /habits and TodayView consistency via isHabitDueToday
    if (!isHabitDueToday(habit, dateKey)) {
      const targetMet =
        habit?.periodProgress &&
        habit.periodProgress.completed >= habit.periodProgress.target;
      return {
        key: "not-scheduled",
        label: targetMet ? "Target met" : "Not today",
        tone: "muted",
        scheduled: false,
        started,
      };
    }
    return { key: "due", label: "Due today", tone: "due", scheduled: true, started };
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
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-accent-soft text-accent-text border border-accent-line whitespace-nowrap">
        <span aria-hidden="true">✓</span>
        <span>{status.label}</span>
      </span>
    );
  }
  if (status.tone === "skipped") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-surface-elevated text-ink-muted border border-line whitespace-nowrap">
        <span aria-hidden="true">»</span>
        <span>{status.label}</span>
      </span>
    );
  }
  if (status.tone === "missed") {
    // Gentle muted red past state — scannable without feeling punitive
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-danger-soft text-danger border border-danger-line whitespace-nowrap">
        <span aria-hidden="true">—</span>
        <span>{status.label}</span>
      </span>
    );
  }
  if (status.tone === "due") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-warning-soft text-warning border border-warning-line whitespace-nowrap">
        <span>{status.label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-surface-elevated text-ink-muted border border-border-subtle whitespace-nowrap">
      {status.label}
    </span>
  );
}

export default function Calendar() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();
  const todayDateKey = getTodayDateKey(user?.timezone);

  const [mode, setMode] = useState("month");
  const [anchorDateKey, setAnchorDateKey] = useState(null);
  const [selectedDateKey, setSelectedDateKey] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [noteState, setNoteState] = useState(null);
  const [noteError, setNoteError] = useState("");
  const [inspectorPage, setInspectorPage] = useState(1);

  const calendarCardRef = useRef(null);
  const inspectorHeaderRef = useRef(null);
  const inspectorNoticeRef = useRef(null);
  const inspectorListRef = useRef(null);
  const [isXlViewport, setIsXlViewport] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= XL_BREAKPOINT_PX : false
  );
  const [calendarHeight, setCalendarHeight] = useState(0);
  const [inspectorChromeHeight, setInspectorChromeHeight] = useState(0);
  const [measuredCardHeights, setMeasuredCardHeights] = useState({});

  const measureLayout = useCallback(() => {
    const isXl =
      typeof window !== "undefined" ? window.innerWidth >= XL_BREAKPOINT_PX : false;
    setIsXlViewport(isXl);

    if (!isXl || mode === "day") {
      setCalendarHeight(0);
      return;
    }

    const calEl = calendarCardRef.current;
    if (calEl) {
      const nextCalH = Math.round(calEl.getBoundingClientRect().height);
      setCalendarHeight((prev) => (Math.abs(prev - nextCalH) > 1 ? nextCalH : prev));
    }

    const headerEl = inspectorHeaderRef.current;
    const noticeEl = inspectorNoticeRef.current;
    // Aside p-5 top+bottom = 40px, border top+bottom = 2px, space-y-4 (16px) between header & list
    // plus extra 16px if notice exists
    const headerH = headerEl ? Math.round(headerEl.getBoundingClientRect().height) : 0;
    const noticeH = noticeEl ? Math.round(noticeEl.getBoundingClientRect().height) + 16 : 0;
    const chromeH = 42 + headerH + 16 + noticeH;
    setInspectorChromeHeight((prev) => (Math.abs(prev - chromeH) > 1 ? chromeH : prev));

    const listEl = inspectorListRef.current;
    if (listEl) {
      const cards = listEl.querySelectorAll("[data-inspector-card-id]");
      if (cards.length > 0) {
        setMeasuredCardHeights((prev) => {
          let changed = false;
          const next = { ...prev };
          cards.forEach((node) => {
            const key = node.getAttribute("data-inspector-card-id");
            const h = Math.round(node.getBoundingClientRect().height);
            if (key && h > 0 && (!next[key] || Math.abs(next[key] - h) > 1)) {
              next[key] = h;
              changed = true;
            }
          });
          return changed ? next : prev;
        });
      }
    }
  }, [mode]);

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
    if (mode === "month") return getMonthRange(anchorParts.year, anchorParts.month);
    if (mode === "week") return { from: weekDays[0], to: weekDays[6] };
    if (mode === "day") return { from: activeSelected, to: activeSelected };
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

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => measureLayout());

    const handleResize = () => measureLayout();
    window.addEventListener("resize", handleResize);

    let observer = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => measureLayout());
      if (calendarCardRef.current) observer.observe(calendarCardRef.current);
      if (inspectorHeaderRef.current) observer.observe(inspectorHeaderRef.current);
      if (inspectorNoticeRef.current) observer.observe(inspectorNoticeRef.current);
      if (inspectorListRef.current) observer.observe(inspectorListRef.current);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      if (observer) observer.disconnect();
    };
  }, [
    measureLayout,
    mode,
    anchorDateKey,
    selectedDateKey,
    categoryFilter,
    inspectorPage,
    isLoading,
    habits.length,
    completionsLoading,
  ]);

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
        data-inspector-card-id={`${habit._id}:${isSelectedToday ? "t" : "r"}:${completion?.note ? "n" : "0"}:${isDone ? "d" : isSkipped ? "s" : "o"}`}
        className="p-3.5 rounded-xl bg-surface-elevated border border-border-subtle space-y-2.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {habit.color && (
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: habit.color }}
              />
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink truncate">
                {habit.name}
              </p>
              <p className="text-xs text-ink-muted truncate">
                {formatScheduleLabel(habit.schedule)}
                {habit.minVersion ? ` · Min: ${habit.minVersion}` : ""}
              </p>
            </div>
          </div>
          {mode !== "agenda" && (
            <div className="shrink-0">
              <StatusBadge status={status} />
            </div>
          )}
        </div>

        {completion?.note && (
          <p className="text-xs text-ink-muted bg-surface rounded-lg px-3 py-2 border border-line">
            {completion.note}
          </p>
        )}

        {isSelectedToday && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button
              type="button"
              disabled={checkInMutation.isPending}
              onClick={() => handleTodayCheckIn(habit, completion)}
              className={`hf-control min-h-[36px] px-2 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 whitespace-nowrap ${
                isDone || isSkipped
                  ? "bg-accent-soft text-accent-text border border-accent-line"
                  : "bg-accent hover:bg-accent-hover text-accent-ink"
              }`}
            >
              {isDone || isSkipped ? (
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Check className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              )}
              <span>
                {isDone
                  ? "Done (Undo)"
                  : isSkipped
                    ? "Skipped (Undo)"
                    : "Mark done"}
              </span>
            </button>

            {skipAllowed && !isSkipped && (
              <button
                type="button"
                disabled={checkInMutation.isPending}
                onClick={() => handleTodaySkip(habit)}
                className="hf-control min-h-[36px] px-2 py-1 rounded-lg text-xs font-medium border border-line bg-surface hover:bg-surface-muted text-ink-muted hover:text-ink inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <SkipForward className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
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
              className="hf-control min-h-[36px] px-2 py-1 rounded-lg text-xs font-medium border border-line bg-surface hover:bg-surface-muted text-ink inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>{completion?.note ? "Edit note" : "Add note"}</span>
            </button>
          </div>
        )}
      </li>
    );
  }

  return (
    <div className="w-full font-sans text-ink">
      <div className="w-full space-y-5">
        {/* Hero & Controls */}
        <section className="rounded-2xl p-5 sm:p-6 bg-surface border border-line">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-xs font-medium text-accent-text mb-1">
                Schedule and history
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink tabular-nums">
                  {periodTitle}
                </h1>
                <div
                  role="group"
                  aria-label="Period navigation"
                  className="inline-flex items-center rounded-lg bg-surface-elevated border border-line overflow-hidden shrink-0"
                >
                  <button
                    type="button"
                    aria-label="Previous"
                    onClick={() => handleNavigate(-1)}
                    className="hf-control min-w-[36px] min-h-[36px] text-ink-muted hover:text-ink hover:bg-surface-muted inline-flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  </button>
                  <span aria-hidden="true" className="w-px h-5 bg-line" />
                  <button
                    type="button"
                    aria-label="Next"
                    onClick={() => handleNavigate(1)}
                    className="hf-control min-w-[36px] min-h-[36px] text-ink-muted hover:text-ink hover:bg-surface-muted inline-flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleJumpToday}
                  disabled={isViewingCurrentPeriod}
                  className={`hf-control min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center shrink-0 ${
                    isViewingCurrentPeriod
                      ? "bg-surface-elevated border border-border-subtle text-ink-subtle opacity-60 cursor-default"
                      : "bg-accent-soft text-accent-text border border-accent-line hover:bg-accent hover:text-accent-ink cursor-pointer"
                  }`}
                >
                  Jump to today
                </button>
              </div>
              <p className="text-xs sm:text-sm text-ink-muted mt-1">
                Review scheduled habits across month, week, day, and agenda views
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 max-w-full min-w-0">
              {completionsLoading && (
                <span className="text-xs font-medium text-ink-muted shrink-0">
                  Syncing…
                </span>
              )}
              <div
                role="group"
                aria-label="Calendar view mode"
                className="inline-flex flex-wrap rounded-lg p-1 bg-surface-elevated border border-border-subtle text-xs font-medium gap-1 shrink-0 max-w-full"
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
                      className={`relative min-h-[32px] px-3 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active ? "text-ink" : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="calendar-mode-pill"
                          transition={
                            prefersReduced ? { duration: 0 } : { duration: 0.18, ease: HF_EASE }
                          }
                          className="absolute inset-0 rounded-md bg-surface border border-line"
                        />
                      )}
                      <span className="relative z-10">{m.label}</span>
                    </button>
                  );
                })}
              </div>

              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setInspectorPage(1);
                }}
                className="w-full sm:w-44 min-w-0 min-h-[40px] px-3 py-2 rounded-lg border border-line bg-surface-elevated text-sm text-ink focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
              >
                <option value="">All categories</option>
                {HABIT_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {displayError && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-danger-soft border border-danger-line text-danger text-sm font-medium text-center"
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
                : "Create your first habit on Today to see your schedule and history here."
            }
            actionLabel={categoryFilter ? "Clear filter" : "Go to Today"}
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
                : "grid grid-cols-1 xl:grid-cols-12 gap-5 items-start"
            }
          >
            {/* Primary Calendar View */}
            {mode !== "day" && (
              <section
                ref={calendarCardRef}
                aria-label={`${mode} calendar view`}
                className="xl:col-span-8 self-start rounded-2xl bg-surface border border-line overflow-hidden"
              >
                {mode === "month" && (
                  <div>
                    <div className="grid grid-cols-7 text-xs font-medium text-center py-2.5 border-b border-line text-ink-muted">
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
                              className="min-h-[56px] sm:min-h-[88px] border-r border-b border-line"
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
                            className={`min-w-0 min-h-[56px] sm:min-h-[88px] p-1.5 sm:p-2 text-left flex flex-col gap-1 border-r border-b border-line transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring ${
                              isSelectedCell ? "bg-accent-soft/70" : "hover:bg-surface-elevated/60"
                            }`}
                          >
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium tabular-nums shrink-0 ${
                                isTodayCell
                                  ? "bg-accent text-accent-ink font-semibold"
                                  : "text-ink"
                              }`}
                            >
                              {dayNumber}
                            </span>

                            {/* Desktop: calm habit chips with non-color symbols */}
                            <div className="hidden sm:flex flex-col gap-1 w-full min-w-0">
                              {dayItems.slice(0, 2).map(({ habit, status }) => (
                                <span
                                  key={habit._id}
                                  className={`px-1.5 py-0.5 rounded text-xs truncate font-medium flex items-center gap-1 ${
                                    status.tone === "done"
                                      ? "bg-accent-soft text-accent-text"
                                      : status.tone === "skipped"
                                        ? "bg-surface-elevated text-ink-muted"
                                        : status.tone === "missed"
                                          ? "bg-danger-soft text-danger"
                                          : "bg-surface-elevated text-ink-muted"
                                  }`}
                                >
                                  <span aria-hidden="true" className="shrink-0">
                                    {status.tone === "done"
                                      ? "✓"
                                      : status.tone === "skipped"
                                        ? "»"
                                        : status.tone === "missed"
                                          ? "—"
                                          : "•"}
                                  </span>
                                  <span className="truncate">{habit.name}</span>
                                </span>
                              ))}
                              {dayItems.length > 2 && (
                                <span className="text-xs font-medium text-ink-subtle px-1 tabular-nums">
                                  +{dayItems.length - 2} more
                                </span>
                              )}
                            </div>

                            {/* Mobile: compact completion dots */}
                            <div className="flex sm:hidden flex-wrap items-center gap-1 pt-0.5">
                              {dayItems.slice(0, 4).map(({ habit, status }) => (
                                <span
                                  key={habit._id}
                                  aria-hidden="true"
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    status.tone === "done"
                                      ? "bg-accent"
                                      : status.tone === "skipped"
                                        ? "bg-ink-muted"
                                        : status.tone === "missed"
                                          ? "bg-danger/70"
                                          : "bg-line-strong"
                                  }`}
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
                  <div className="grid grid-cols-1 sm:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-line overflow-x-auto">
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
                          className={`p-3 space-y-2 sm:min-h-[240px] min-w-0 ${
                            isSelectedCol ? "bg-accent-soft/40" : ""
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectDay(dateKey)}
                            aria-pressed={isSelectedCol}
                            className={`w-full text-left sm:text-center pb-2 border-b border-line text-xs font-medium whitespace-nowrap tabular-nums cursor-pointer ${
                              isTodayCol ? "text-accent-text font-semibold" : "text-ink-muted"
                            }`}
                          >
                            {formatShortDayHeader(dateKey)}
                          </button>

                          {dayItems.length === 0 ? (
                            <p className="text-xs text-ink-subtle">No habits</p>
                          ) : (
                            <ul className="space-y-1.5">
                              {dayItems.map(({ habit, status }) => (
                                <li key={habit._id}>
                                  <button
                                    type="button"
                                    title={`${habit.name} — ${status.label}`}
                                    onClick={() => handleSelectDay(dateKey)}
                                    className={`w-full text-left p-2 rounded-lg text-xs border space-y-0.5 cursor-pointer hover:border-line-strong ${
                                      status.tone === "missed"
                                        ? "bg-danger-soft border-danger-line"
                                        : "bg-surface-elevated border-border-subtle"
                                    }`}
                                  >
                                    <div className="font-medium text-ink truncate">
                                      {habit.name}
                                    </div>
                                    <div
                                      className={`text-xs ${
                                        status.tone === "missed"
                                          ? "text-danger"
                                          : "text-ink-muted"
                                      }`}
                                    >
                                      {status.tone === "done"
                                        ? "✓ Done"
                                        : status.tone === "skipped"
                                          ? "» Skipped"
                                          : status.tone === "missed"
                                            ? "— Missed"
                                            : status.label}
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
                  <div className="p-4 sm:p-5 space-y-3">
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
                          className={`rounded-xl p-3 border transition-colors ${
                            isSelectedRow
                              ? "border-accent-line bg-accent-soft/30"
                              : "border-line"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectDay(dateKey)}
                            aria-pressed={isSelectedRow}
                            className="w-full flex items-center justify-between gap-2 text-left mb-2 cursor-pointer"
                          >
                            <span
                              className={`text-xs font-medium tabular-nums ${
                                isTodayRow ? "text-accent-text font-semibold" : "text-ink"
                              }`}
                            >
                              {formatAgendaDayHeader(dateKey)}
                              {isTodayRow ? " (Today)" : ""}
                            </span>
                            <span className="text-xs text-ink-subtle tabular-nums">
                              {dayItems.length}{" "}
                              {dayItems.length === 1 ? "habit" : "habits"}
                            </span>
                          </button>

                          {dayItems.length === 0 ? (
                            <p className="text-xs text-ink-muted">Not scheduled</p>
                          ) : (
                            <ul className="space-y-1.5">
                              {dayItems.map(({ habit, status }) => (
                                <li
                                  key={habit._id}
                                  className="px-3 py-2 rounded-lg bg-surface-elevated border border-border-subtle flex items-center justify-between gap-2 text-xs"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    {habit.color && (
                                      <span
                                        aria-hidden="true"
                                        className="w-2 h-2 rounded-full shrink-0"
                                        style={{ backgroundColor: habit.color }}
                                      />
                                    )}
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
              style={
                mode !== "day" && isXlViewport && calendarHeight > 0
                  ? { height: `${calendarHeight}px` }
                  : undefined
              }
              className={`${
                mode === "day" ? "w-full" : "xl:col-span-4"
              } rounded-2xl p-5 bg-surface border border-line flex flex-col gap-4 min-h-0`}
            >
              <div
                ref={inspectorHeaderRef}
                className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-line shrink-0"
              >
                <div>
                  <div className="text-xs font-medium text-accent-text">
                    {isSelectedToday
                      ? "Today check-in"
                      : isSelectedPast
                        ? "Read-only history"
                        : "Upcoming schedule"}
                  </div>
                  <h2 className="text-base font-semibold text-ink mt-0.5 tabular-nums">
                    {formatDateKeyLabel(activeSelected)}
                  </h2>
                </div>
                {!isSelectedToday && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-surface-elevated border border-line text-ink-muted">
                    <Lock className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                    <span>{isSelectedPast ? "Locked" : "Future"}</span>
                  </span>
                )}
              </div>

              {!isSelectedToday && (
                <p ref={inspectorNoticeRef} className="text-xs text-ink-muted shrink-0">
                  {isSelectedPast
                    ? "Past days are read-only history. Only today's habits can be edited."
                    : "Future days are read-only previews of your scheduled habits."}
                </p>
              )}

              {(() => {
                const useDynamicHeight =
                  mode !== "day" &&
                  isXlViewport &&
                  calendarHeight > 0 &&
                  inspectorChromeHeight > 0;

                let pages = [];
                if (useDynamicHeight) {
                  const getCardHeight = (habit) => {
                    const comp = selectedDateCompletions.get(String(habit._id)) || null;
                    const isDone = comp?.status === "done";
                    const isSkipped = comp?.status === "skipped";
                    const key = `${habit._id}:${isSelectedToday ? "t" : "r"}:${comp?.note ? "n" : "0"}:${isDone ? "d" : isSkipped ? "s" : "o"}`;
                    if (measuredCardHeights[key]) return measuredCardHeights[key];
                    return estimateInspectorCardHeight({
                      isSelectedToday,
                      hasNote: Boolean(comp?.note),
                      skipAllowed: canSkipHabit(habit),
                    });
                  };

                  const availableNoPager = Math.max(
                    0,
                    calendarHeight - inspectorChromeHeight
                  );
                  const totalNeeded = habits.reduce(
                    (acc, h, idx) =>
                      acc + getCardHeight(h) + (idx === 0 ? 0 : INSPECTOR_CARD_GAP),
                    0
                  );

                  if (totalNeeded <= availableNoPager) {
                    pages = [habits];
                  } else {
                    const availableWithPager = Math.max(
                      0,
                      availableNoPager - (INSPECTOR_PAGER_HEIGHT + 16)
                    );
                    pages = paginateByHeight(
                      habits,
                      getCardHeight,
                      availableWithPager,
                      INSPECTOR_CARD_GAP
                    );
                  }
                } else {
                  for (let i = 0; i < habits.length; i += INSPECTOR_PAGE_SIZE) {
                    pages.push(habits.slice(i, i + INSPECTOR_PAGE_SIZE));
                  }
                  if (pages.length === 0) pages = [[]];
                }

                const totalInspectorPages = Math.max(1, pages.length);
                const safeInspectorPage = Math.min(inspectorPage, totalInspectorPages);
                const paginatedHabits = pages[safeInspectorPage - 1] || [];

                return (
                  <>
                    <ul
                      ref={inspectorListRef}
                      className="space-y-2.5 flex-1 min-h-0 overflow-y-auto"
                    >
                      {paginatedHabits.map((habit) => renderDayInspectorCard(habit))}
                    </ul>

                    {totalInspectorPages > 1 && (
                      <div className="mt-auto shrink-0 flex items-center justify-between gap-2 pt-3 border-t border-line text-xs">
                        <button
                          type="button"
                          disabled={safeInspectorPage <= 1}
                          onClick={() =>
                            setInspectorPage((prev) => Math.max(1, prev - 1))
                          }
                          className="hf-control min-h-[36px] px-3 rounded-lg bg-surface-elevated border border-line text-ink-muted hover:text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                          <span>Prev</span>
                        </button>
                        <span className="text-ink-muted font-medium tabular-nums">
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
                          className="hf-control min-h-[36px] px-3 rounded-lg bg-surface-elevated border border-line text-ink-muted hover:text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
                        >
                          <span>Next</span>
                          <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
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
