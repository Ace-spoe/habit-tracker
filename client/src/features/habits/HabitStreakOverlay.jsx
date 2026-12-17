import { useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBoxArchive,
  faCheck,
  faFire,
  faPenToSquare,
  faRotateLeft,
  faTrash,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "../../components/ui/Dialog";
import { useAuth } from "../../context/AuthContext";
import {
  addDaysToDateKey,
  formatDateKeyLabel,
  getHeatmapRange,
  getIsoWeekdayFromDateKey,
  getTodayDateKey,
  isWithinBackdateWindow,
} from "../../lib/dateKey";
import { useCheckInHabit, useHabitCompletions } from "../../hooks/useHabits";
import CategoryIcon from "./CategoryIcon";
import { getColorLabel } from "./categoryConstants";
import Heatmap from "./Heatmap";
import NoteDialog from "./NoteDialog";
import {
  canSkipHabit,
  formatScheduleLabel,
  getEffectiveSchedule,
} from "./scheduleUtils";

function formatStreakUnit(schedule, count) {
  if (schedule.type === "timesPerWeek") {
    return count === 1 ? "week" : "weeks";
  }
  if (schedule.type === "timesPerMonth") {
    return count === 1 ? "month" : "months";
  }
  return count === 1 ? "day" : "days";
}

function computeMonthlyRate(habit, completionsByDate, todayKey) {
  if (!completionsByDate || completionsByDate.size === 0) {
    return 0;
  }

  const schedule = getEffectiveSchedule(habit);
  const fromKey = addDaysToDateKey(todayKey, -29);
  let doneCount = 0;
  let eligibleCount = 0;

  let cursor = fromKey;
  let guard = 0;
  while (cursor <= todayKey && guard < 35) {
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
    const target = (schedule.target || 1) * 4;
    return target > 0 ? Math.min(100, Math.round((doneCount / target) * 100)) : 0;
  }

  if (schedule.type === "timesPerMonth") {
    const target = schedule.target || 1;
    return target > 0 ? Math.min(100, Math.round((doneCount / target) * 100)) : 0;
  }

  if (eligibleCount === 0) return 0;
  return Math.round((doneCount / eligibleCount) * 100);
}

export default function HabitStreakOverlay({
  habit,
  onClose,
  onEdit,
  onArchive,
  onRestore,
  onDelete,
  onToggleComplete,
}) {
  const { user } = useAuth();
  const timeZone = user?.timezone || "UTC";
  const todayDateKey = getTodayDateKey(timeZone);
  const [noteState, setNoteState] = useState(null);
  const [noteError, setNoteError] = useState("");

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

  const recentNotes = useMemo(() => {
    return completions
      .filter((c) => typeof c?.note === "string" && c.note.trim().length > 0)
      .sort((a, b) => (a.dateKey < b.dateKey ? 1 : -1))
      .slice(0, 3);
  }, [completions]);

  if (!habit) return null;

  const schedule = getEffectiveSchedule(habit);
  const scheduleLabel = formatScheduleLabel(schedule);
  const currentStreak = habit.currentStreak ?? habit.streak ?? 0;
  const bestStreak = habit.bestStreak ?? currentStreak;
  const monthlyRate = computeMonthlyRate(habit, completionsByDate, todayDateKey);
  const colorLabel = getColorLabel(habit.color);
  const isArchived = Boolean(habit.archivedAt);
  const isDoneToday = Boolean(habit.doneToday);
  const isSkippedToday = Boolean(habit.skippedToday);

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
          className="hf-glass-strong w-[calc(100%-1.5rem)] max-w-2xl p-5 sm:p-7 max-h-[92vh] space-y-5"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                aria-hidden="true"
                className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-accent-soft text-accent-soft-ink border border-accent-line"
                style={
                  habit.color
                    ? { backgroundColor: `${habit.color}22`, color: habit.color }
                    : undefined
                }
              >
                <CategoryIcon
                  icon={habit.icon}
                  category={habit.category || "Other"}
                  className="w-5 h-5"
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-accent-text bg-accent-soft border border-accent-line">
                    {scheduleLabel}
                  </span>
                  {(habit.category || colorLabel) && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium text-ink-muted hf-nested-card">
                      {habit.color && (
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: habit.color }}
                        />
                      )}
                      <span>{habit.category || colorLabel}</span>
                    </span>
                  )}
                  {isArchived && (
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-warning bg-warning-soft border border-warning-line">
                      Archived
                    </span>
                  )}
                </div>
                <DialogTitle className="text-xl sm:text-2xl font-semibold text-ink tracking-tight truncate">
                  {habit.name}
                </DialogTitle>
                <DialogDescription className="text-xs text-ink-muted mt-0.5">
                  12-week streak board, consistency metrics, and quick actions
                </DialogDescription>
              </div>
            </div>

            <DialogClose asChild>
              <button
                type="button"
                aria-label="Close streak overlay"
                className="hf-btn-lively min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hf-nested-card text-ink-muted hover:text-ink cursor-pointer shrink-0"
              >
                <FontAwesomeIcon icon={faXmark} className="w-4 h-4" aria-hidden="true" />
              </button>
            </DialogClose>
          </div>

          {/* 3 Compact Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="hf-nested-card rounded-2xl p-3.5 text-center">
              <p className="text-[11px] font-medium text-ink-muted mb-0.5">
                Current Streak
              </p>
              <p className="text-lg font-semibold text-warning inline-flex items-center justify-center gap-1.5">
                <FontAwesomeIcon icon={faFire} className="w-4 h-4" aria-hidden="true" />
                <span>
                  {currentStreak} {formatStreakUnit(schedule, currentStreak)}
                </span>
              </p>
            </div>

            <div className="hf-nested-card rounded-2xl p-3.5 text-center">
              <p className="text-[11px] font-medium text-ink-muted mb-0.5">
                Best Streak
              </p>
              <p className="text-lg font-semibold text-success">
                {bestStreak} {formatStreakUnit(schedule, bestStreak)}
              </p>
            </div>

            <div className="hf-nested-card rounded-2xl p-3.5 text-center">
              <p className="text-[11px] font-medium text-ink-muted mb-0.5">
                Monthly Rate
              </p>
              <p className="text-lg font-semibold text-accent-text">
                {isLoading ? "…" : `${monthlyRate}%`}
              </p>
            </div>
          </div>

          {/* 12-week Git-like Streak Board */}
          <Heatmap
            todayDateKey={todayDateKey}
            completionsByDate={completionsByDate}
            onSelectDate={(dateKey) => {
              if (!isArchived && isWithinBackdateWindow(dateKey, todayDateKey, 0)) {
                const existing = completionsByDate.get(dateKey);
                setNoteError("");
                setNoteState({
                  dateKey,
                  status: existing?.status || "done",
                  note: existing?.note || "",
                });
              }
            }}
          />

          {/* Min version & Recent Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="hf-nested-card rounded-2xl p-4 space-y-2 text-xs">
              <h3 className="font-semibold text-ink">Habit Details</h3>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">Minimum version</span>
                <span className="font-medium text-ink text-right">
                  {habit.minVersion || "Not set"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">Reminder</span>
                <span className="font-medium text-ink">
                  {habit.reminder?.enabled ? habit.reminder.time : "Off"}
                </span>
              </div>
            </div>

            <div className="hf-nested-card rounded-2xl p-4 space-y-2 text-xs">
              <h3 className="font-semibold text-ink">Recent Notes</h3>
              {recentNotes.length === 0 ? (
                <p className="text-ink-muted">No reflection notes logged yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {recentNotes.map((entry) => (
                    <li key={entry.dateKey} className="text-ink-muted">
                      <span className="font-medium text-ink">
                        {formatDateKeyLabel(entry.dateKey)}:
                      </span>{" "}
                      <span>{entry.note}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              {!isArchived && onToggleComplete && (
                <button
                  type="button"
                  onClick={() => onToggleComplete(habit)}
                  className={`hf-btn-lively min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
                    isDoneToday
                      ? "bg-accent-soft text-accent-soft-ink border border-accent-line"
                      : isSkippedToday
                      ? "bg-warning-soft text-warning border border-warning-line"
                      : "bg-accent hover:bg-accent-hover text-accent-ink"
                  }`}
                >
                  <FontAwesomeIcon icon={faCheck} className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {isDoneToday
                      ? "Done Today (Click to Undo)"
                      : isSkippedToday
                      ? "Undo Skip"
                      : "Complete Today"}
                  </span>
                </button>
              )}

              {onEdit && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(habit);
                  }}
                  className="hf-btn-lively min-h-[44px] px-4 py-2 rounded-xl hf-nested-card text-xs font-semibold text-ink hover:border-accent-line inline-flex items-center gap-2 cursor-pointer"
                >
                  <FontAwesomeIcon icon={faPenToSquare} className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>
              )}

              {!isArchived && onArchive && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onArchive(habit);
                  }}
                  className="hf-btn-lively min-h-[44px] px-4 py-2 rounded-xl hf-nested-card text-xs font-semibold text-ink-muted hover:text-warning inline-flex items-center gap-2 cursor-pointer"
                >
                  <FontAwesomeIcon icon={faBoxArchive} className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Archive</span>
                </button>
              )}

              {isArchived && onRestore && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRestore(habit);
                  }}
                  className="hf-btn-lively min-h-[44px] px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-ink text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <FontAwesomeIcon icon={faRotateLeft} className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Restore</span>
                </button>
              )}

              {onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDelete(habit._id);
                  }}
                  className="hf-btn-lively min-h-[44px] px-4 py-2 rounded-xl bg-danger-soft border border-danger-line text-danger text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <FontAwesomeIcon icon={faTrash} className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              )}
            </div>

            <DialogClose asChild>
              <button
                type="button"
                className="hf-btn-lively min-h-[44px] px-5 py-2 rounded-xl hf-nested-card text-xs font-semibold text-ink cursor-pointer"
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
