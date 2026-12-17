import { useMemo, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "../components/ui/Dialog";
import EmptyState from "../components/ui/EmptyState";
import { useAuth } from "../context/AuthContext";
import {
  addDaysToDateKey,
  getHeatmapRange,
  getIsoWeekdayFromDateKey,
  getMonthRange,
  getTodayDateKey,
  isWithinBackdateWindow,
  parseDateKeyParts,
} from "../lib/dateKey";
import {
  useCheckInHabit,
  useHabitCompletions,
} from "../hooks/useHabits";
import {
  canSkipHabit,
  formatScheduleLabel,
  getEffectiveSchedule,
} from "../features/habits/scheduleUtils";
import Heatmap from "../features/habits/Heatmap";
import MonthCalendar from "../features/habits/MonthCalendar";
import NoteDialog from "../features/habits/NoteDialog";
import CategoryIcon from "../features/habits/CategoryIcon";

function formatStreakUnit(schedule, count) {
  if (schedule.type === "timesPerWeek") {
    return count === 1 ? "week" : "weeks";
  }
  if (schedule.type === "timesPerMonth") {
    return count === 1 ? "month" : "months";
  }
  return count === 1 ? "day" : "days";
}

function computeCompletionRate(habit, completionsByDate, fromKey, todayKey) {
  if (!completionsByDate || completionsByDate.size === 0) {
    return 0;
  }

  const schedule = getEffectiveSchedule(habit);
  let doneCount = 0;
  let eligibleCount = 0;

  let cursor = fromKey;
  let guard = 0;
  while (cursor <= todayKey && guard < 100) {
    guard += 1;
    const completion = completionsByDate.get(cursor);
    const status = completion?.status;

    if (schedule.type === "weekdays") {
      const weekday = getIsoWeekdayFromDateKey(cursor);
      const isScheduled =
        Array.isArray(schedule.days) && schedule.days.includes(weekday);
      if (isScheduled && status !== "skipped") {
        eligibleCount += 1;
        if (status === "done") doneCount += 1;
      }
    } else if (schedule.type === "daily") {
      if (status !== "skipped") {
        eligibleCount += 1;
        if (status === "done") doneCount += 1;
      }
    } else {
      if (status === "done") doneCount += 1;
    }

    cursor = addDaysToDateKey(cursor, 1);
  }

  if (schedule.type === "timesPerWeek") {
    const target = (schedule.target || 1) * 12;
    return target > 0 ? Math.min(100, Math.round((doneCount / target) * 100)) : 0;
  }

  if (schedule.type === "timesPerMonth") {
    const target = (schedule.target || 1) * 3;
    return target > 0 ? Math.min(100, Math.round((doneCount / target) * 100)) : 0;
  }

  if (eligibleCount === 0) return 0;
  return Math.round((doneCount / eligibleCount) * 100);
}

export default function HabitDetail({ habit, onClose }) {
  const { user } = useAuth();
  const timeZone = user?.timezone || "UTC";
  const todayDateKey = getTodayDateKey(timeZone);
  const todayParts = parseDateKeyParts(todayDateKey) || {
    year: new Date().getUTCFullYear(),
    month: new Date().getUTCMonth() + 1,
  };

  const [viewedMonth, setViewedMonth] = useState({
    year: todayParts.year,
    month: todayParts.month,
  });
  const [noteState, setNoteState] = useState(null);
  const [noteError, setNoteError] = useState("");

  const heatmapRange = useMemo(
    () => getHeatmapRange(todayDateKey, 12),
    [todayDateKey]
  );

  const monthRange = useMemo(
    () => getMonthRange(viewedMonth.year, viewedMonth.month),
    [viewedMonth.year, viewedMonth.month]
  );

  const fetchFrom =
    monthRange.from < heatmapRange.from ? monthRange.from : heatmapRange.from;
  const fetchTo =
    monthRange.to > todayDateKey ? monthRange.to : todayDateKey;

  const { data: completionsResponse, isLoading } = useHabitCompletions(
    habit?._id,
    {
      from: fetchFrom,
      to: fetchTo,
      enabled: Boolean(habit),
    }
  );

  const checkInMutation = useCheckInHabit();

  const completions = useMemo(
    () => completionsResponse?.data || [],
    [completionsResponse]
  );

  const completionsByDate = useMemo(() => {
    const map = new Map();
    for (const item of completions) {
      if (item?.dateKey) {
        map.set(item.dateKey, item);
      }
    }
    return map;
  }, [completions]);

  if (!habit) return null;

  const schedule = getEffectiveSchedule(habit);
  const currentStreak = habit.currentStreak ?? habit.streak ?? 0;
  const bestStreak = habit.bestStreak ?? currentStreak;
  const completionRate = computeCompletionRate(
    habit,
    completionsByDate,
    heatmapRange.from,
    todayDateKey
  );

  async function handleSetStatus({ dateKey, status, note }) {
    await checkInMutation.mutateAsync({
      habitId: habit._id,
      dateKey,
      completed: true,
      status,
      note,
    });
  }

  async function handleClear(dateKey) {
    await checkInMutation.mutateAsync({
      habitId: habit._id,
      dateKey,
      completed: false,
    });
  }

  async function handleNoteSubmit({ status, note }) {
    if (!noteState?.dateKey) return;
    setNoteError("");
    try {
      await checkInMutation.mutateAsync({
        habitId: habit._id,
        dateKey: noteState.dateKey,
        completed: true,
        status,
        note,
      });
      setNoteState(null);
    } catch (error) {
      setNoteError(error?.message || "Failed to save note");
    }
  }

  function openNoteForDate({ dateKey, status, note }) {
    setNoteError("");
    setNoteState({ dateKey, status, note });
  }

  return (
    <>
      <Dialog
        open={Boolean(habit)}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="hf-glass-strong w-[calc(100%-1.5rem)] max-w-2xl p-5 sm:p-8 max-h-[92vh] space-y-6"
        >
          {/* Header */}
          <div className="flex justify-between items-start gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div
                aria-hidden="true"
                className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-accent-soft text-accent-soft-ink border border-accent-line mt-1"
                style={habit.color ? { backgroundColor: `${habit.color}22`, color: habit.color } : undefined}
              >
                <CategoryIcon
                  icon={habit.icon}
                  category={habit.category || "Other"}
                  className="w-5 h-5"
                />
              </div>
              <div className="min-w-0">
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider text-accent-text bg-accent-soft border border-accent-line mb-1.5">
                  {formatScheduleLabel(schedule)}
                </span>
                <DialogTitle className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
                  {habit.name}
                </DialogTitle>
                <DialogDescription className="text-xs text-ink-subtle mt-0.5">
                  12-week history, streaks, and today&apos;s check-in editor
                </DialogDescription>
              </div>
            </div>

            <DialogClose asChild>
              <button
                type="button"
                aria-label="Close habit details"
                className="hf-btn-lively min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hf-nested-card text-ink-subtle hover:text-ink transition-colors cursor-pointer"
              >
                <svg
                  className="w-5 h-5"
                  aria-hidden="true"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </DialogClose>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="hf-nested-card rounded-2xl p-3.5 text-center">
              <p className="text-[11px] font-semibold text-ink-subtle mb-0.5">
                Current Streak
              </p>
              <p className="text-lg font-extrabold text-ink">
                {currentStreak} {formatStreakUnit(schedule, currentStreak)}
              </p>
            </div>

            <div className="hf-nested-card rounded-2xl p-3.5 text-center">
              <p className="text-[11px] font-semibold text-ink-subtle mb-0.5">
                Best Streak
              </p>
              <p className="text-lg font-extrabold text-ink">
                {bestStreak} {formatStreakUnit(schedule, bestStreak)}
              </p>
            </div>

            <div className="hf-nested-card rounded-2xl p-3.5 text-center">
              <p className="text-[11px] font-semibold text-ink-subtle mb-0.5">
                Completion Rate
              </p>
              <p className="text-lg font-extrabold text-accent-text">
                {completionRate}%
              </p>
            </div>
          </div>

          {/* Empty State for New Habits */}
          {!isLoading && completions.length === 0 && (
            <EmptyState
              title="No check-ins recorded yet"
              description="Complete your first check-in today to start building your streak."
              actionLabel="Check in today"
              onAction={() =>
                handleSetStatus({
                  dateKey: todayDateKey,
                  status: "done",
                  note: "",
                })
              }
              className="bg-accent-soft border-accent-line rounded-2xl p-4 sm:p-5"
            />
          )}

          {/* 12-Week Heatmap */}
          <Heatmap
            todayDateKey={todayDateKey}
            completionsByDate={completionsByDate}
            onSelectDate={(dateKey) => {
              if (isWithinBackdateWindow(dateKey, todayDateKey, 0)) {
                const existing = completionsByDate.get(dateKey);
                openNoteForDate({
                  dateKey,
                  status: existing?.status || "done",
                  note: existing?.note || "",
                });
              }
            }}
          />

          {/* Editable Month Calendar (Today-only edit window) */}
          <MonthCalendar
            habit={habit}
            todayDateKey={todayDateKey}
            completionsByDate={completionsByDate}
            onSetStatus={handleSetStatus}
            onClear={handleClear}
            onOpenNote={openNoteForDate}
            isPending={checkInMutation.isPending}
            onMonthChange={(year, month) => setViewedMonth({ year, month })}
          />

          {/* Footer */}
          <div className="pt-1 flex justify-end">
            <DialogClose asChild>
              <button
                type="button"
                className="min-h-[44px] px-6 py-2.5 bg-surface-muted hover:bg-surface-muted/80 text-ink font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Close
              </button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>

      <NoteDialog
        open={Boolean(noteState)}
        onOpenChange={(open) => {
          if (!open) {
            setNoteState(null);
            setNoteError("");
          }
        }}
        habitName={habit.name}
        dateKey={noteState?.dateKey || todayDateKey}
        initialStatus={noteState?.status || "done"}
        initialNote={noteState?.note || ""}
        canSkip={canSkipHabit(habit)}
        onSubmit={handleNoteSubmit}
        isSubmitting={checkInMutation.isPending}
        serverError={noteError}
      />
    </>
  );
}
