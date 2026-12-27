import { useMemo, useState } from "react";
import { X } from "lucide-react";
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
    } else if (status === "done") {
      doneCount += 1;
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
  const hasExplicitIcon = Boolean(
    habit.icon || (habit.category && habit.category !== "Other")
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
          className="bg-surface border border-line w-[calc(100%-1.5rem)] max-w-2xl p-5 sm:p-6 max-h-[92vh] space-y-5 rounded-2xl"
        >
          {/* Header */}
          <div className="flex justify-between items-start gap-4">
            <div className="flex items-start gap-3 min-w-0">
              {hasExplicitIcon ? (
                <div
                  aria-hidden="true"
                  className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-surface-elevated border border-border-subtle text-ink-muted mt-0.5"
                >
                  <CategoryIcon
                    icon={habit.icon}
                    category={habit.category}
                    className="w-4 h-4"
                  />
                </div>
              ) : habit.color ? (
                <span
                  aria-hidden="true"
                  className="w-3 h-3 rounded-full shrink-0 mt-2.5"
                  style={{ backgroundColor: habit.color }}
                />
              ) : null}

              <div className="min-w-0">
                <span className="inline-block px-2 py-0.5 rounded-md text-xs font-medium text-accent-text bg-accent-soft border border-accent-line mb-1">
                  {formatScheduleLabel(schedule)}
                </span>
                <DialogTitle className="text-xl sm:text-2xl font-semibold text-ink tracking-tight">
                  {habit.name}
                </DialogTitle>
                <DialogDescription className="text-xs text-ink-muted mt-0.5">
                  12-week history, streaks, and today&apos;s check-in editor
                </DialogDescription>
              </div>
            </div>

            <DialogClose asChild>
              <button
                type="button"
                aria-label="Close habit details"
                className="hf-control min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-surface-elevated border border-line text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </DialogClose>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-surface-elevated border border-border-subtle rounded-xl p-3.5 text-center">
              <p className="text-xs font-medium text-ink-muted mb-0.5">
                Current streak
              </p>
              <p className="text-lg font-semibold text-ink tabular-nums">
                {currentStreak} {formatStreakUnit(schedule, currentStreak)}
              </p>
            </div>

            <div className="bg-surface-elevated border border-border-subtle rounded-xl p-3.5 text-center">
              <p className="text-xs font-medium text-ink-muted mb-0.5">
                Best streak
              </p>
              <p className="text-lg font-semibold text-ink tabular-nums">
                {bestStreak} {formatStreakUnit(schedule, bestStreak)}
              </p>
            </div>

            <div className="bg-surface-elevated border border-border-subtle rounded-xl p-3.5 text-center">
              <p className="text-xs font-medium text-ink-muted mb-0.5">
                Completion rate
              </p>
              <p className="text-lg font-semibold text-accent-text tabular-nums">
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
              className="bg-accent-soft border-accent-line rounded-xl p-4 sm:p-5"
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
                className="hf-control min-h-[40px] px-5 py-2 bg-surface-elevated border border-line hover:bg-surface-muted text-ink font-medium text-xs rounded-lg cursor-pointer"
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
