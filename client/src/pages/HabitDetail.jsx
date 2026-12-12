import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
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
      <Dialog.Root
        open={Boolean(habit)}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 bg-white rounded-3xl p-5 sm:p-8 shadow-2xl border border-teal-100/80 max-h-[92vh] overflow-y-auto focus:outline-none space-y-6">
            {/* Header */}
            <div className="flex justify-between items-start gap-4">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider text-teal-800 bg-teal-50 border border-teal-200/80 mb-1.5">
                  {formatScheduleLabel(schedule)}
                </span>
                <Dialog.Title className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  {habit.name}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500 mt-0.5">
                  12-week history, streaks, and 7-day check-in editor
                </Dialog.Description>
              </div>

              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close habit details"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors border border-slate-200/70 cursor-pointer"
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
              </Dialog.Close>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-3.5 text-center">
                <p className="text-[11px] font-semibold text-slate-500 mb-0.5">
                  Current Streak
                </p>
                <p className="text-lg font-extrabold text-slate-900">
                  {currentStreak} {formatStreakUnit(schedule, currentStreak)}
                </p>
              </div>

              <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-3.5 text-center">
                <p className="text-[11px] font-semibold text-slate-500 mb-0.5">
                  Best Streak
                </p>
                <p className="text-lg font-extrabold text-slate-900">
                  {bestStreak} {formatStreakUnit(schedule, bestStreak)}
                </p>
              </div>

              <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-3.5 text-center">
                <p className="text-[11px] font-semibold text-slate-500 mb-0.5">
                  Completion Rate
                </p>
                <p className="text-lg font-extrabold text-teal-800">
                  {completionRate}%
                </p>
              </div>
            </div>

            {/* Empty State for New Habits */}
            {!isLoading && completions.length === 0 && (
              <div className="bg-teal-50/70 border border-teal-200/80 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-900">
                    No check-ins recorded yet
                  </p>
                  <p className="text-xs text-slate-600">
                    Complete your first check-in today or pick any day in the last 7 days below to start building your streak.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={checkInMutation.isPending}
                  onClick={() =>
                    handleSetStatus({
                      dateKey: todayDateKey,
                      status: "done",
                      note: "",
                    })
                  }
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-teal-400 hover:bg-teal-500 text-slate-950 font-bold text-xs transition-colors shrink-0 cursor-pointer"
                >
                  Check in today
                </button>
              </div>
            )}

            {/* 12-Week Heatmap */}
            <Heatmap
              todayDateKey={todayDateKey}
              completionsByDate={completionsByDate}
              onSelectDate={(dateKey) => {
                if (isWithinBackdateWindow(dateKey, todayDateKey, 7)) {
                  const existing = completionsByDate.get(dateKey);
                  openNoteForDate({
                    dateKey,
                    status: existing?.status || "done",
                    note: existing?.note || "",
                  });
                }
              }}
            />

            {/* Editable Month Calendar (7-day window) */}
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
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="min-h-[44px] px-6 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                >
                  Close
                </button>
              </Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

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
