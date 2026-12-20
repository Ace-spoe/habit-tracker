import { useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCalendarDays, faFire, faXmark } from "@fortawesome/free-solid-svg-icons";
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
import NoteDialog from "./NoteDialog";
import {
  canSkipHabit,
  formatScheduleLabel,
  getEffectiveSchedule,
} from "./scheduleUtils";

function formatStreakUnit(schedule, count) {
  if (schedule.type === "timesPerWeek") {
    return count === 1 ? "wk" : "wks";
  }
  if (schedule.type === "timesPerMonth") {
    return count === 1 ? "mo" : "mos";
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
  onOpenFullDetail,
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

  if (!habit) return null;

  const schedule = getEffectiveSchedule(habit);
  const scheduleLabel = formatScheduleLabel(schedule);
  const currentStreak = habit.currentStreak ?? habit.streak ?? 0;
  const bestStreak = habit.bestStreak ?? currentStreak;
  const monthlyRate = computeMonthlyRate(habit, completionsByDate, todayDateKey);
  const colorLabel = getColorLabel(habit.color);
  const categoryLabel = habit.category || colorLabel || "";
  const isArchived = Boolean(habit.archivedAt);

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
          className="hf-glass-strong w-[calc(100%-1.5rem)] max-w-[420px] p-5 max-h-[92vh] overflow-y-auto space-y-4"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                aria-hidden="true"
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-accent-soft text-accent-soft-ink border border-accent-line"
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
                <DialogTitle className="text-base sm:text-lg font-semibold text-ink tracking-tight truncate">
                  {habit.name}
                </DialogTitle>
                <DialogDescription className="text-xs text-ink-muted truncate mt-0.5">
                  {scheduleLabel}
                  {categoryLabel ? ` · ${categoryLabel}` : ""}
                  {isArchived ? " · Archived" : ""}
                </DialogDescription>
              </div>
            </div>

            <DialogClose asChild>
              <button
                type="button"
                aria-label="Close"
                className="hf-btn-lively min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hf-nested-card text-ink-muted hover:text-ink cursor-pointer shrink-0"
              >
                <FontAwesomeIcon icon={faXmark} className="w-4 h-4" aria-hidden="true" />
              </button>
            </DialogClose>
          </div>

          {/* 3-Column Stat Grid */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="hf-nested-card rounded-2xl p-3 text-center">
              <p className="text-[11px] font-medium text-ink-muted mb-0.5">
                Current
              </p>
              <p className="text-sm sm:text-base font-semibold text-warning inline-flex items-center justify-center gap-1">
                <FontAwesomeIcon icon={faFire} className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {currentStreak} {formatStreakUnit(schedule, currentStreak)}
                </span>
              </p>
            </div>

            <div className="hf-nested-card rounded-2xl p-3 text-center">
              <p className="text-[11px] font-medium text-ink-muted mb-0.5">
                Best
              </p>
              <p className="text-sm sm:text-base font-semibold text-success">
                {bestStreak} {formatStreakUnit(schedule, bestStreak)}
              </p>
            </div>

            <div className="hf-nested-card rounded-2xl p-3 text-center">
              <p className="text-[11px] font-medium text-ink-muted mb-0.5">
                Rate
              </p>
              <p className="text-sm sm:text-base font-semibold text-accent-text">
                {isLoading ? "…" : `${monthlyRate}%`}
              </p>
            </div>
          </div>

          {/* Streak Board (12 Weeks) */}
          <section
            aria-label="Streak Board (12 Weeks)"
            className="hf-nested-card rounded-2xl p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <h3 className="font-semibold text-ink">
                Streak Board (12 Weeks)
              </h3>
              <div
                className="flex items-center gap-1 text-[11px] text-ink-muted shrink-0"
                aria-hidden="true"
              >
                <span>Less</span>
                <span
                  className="w-2.5 h-2.5 rounded-[3px] inline-block"
                  style={{ backgroundColor: "var(--hf-heat-0)" }}
                />
                <span
                  className="w-2.5 h-2.5 rounded-[3px] inline-block"
                  style={{ backgroundColor: "var(--hf-heat-1)" }}
                />
                <span
                  className="w-2.5 h-2.5 rounded-[3px] inline-block"
                  style={{ backgroundColor: "var(--hf-heat-2)" }}
                />
                <span
                  className="w-2.5 h-2.5 rounded-[3px] inline-block"
                  style={{ backgroundColor: "var(--hf-heat-3)" }}
                />
                <span>More</span>
              </div>
            </div>

            <div className="grid grid-cols-12 gap-1.5 w-full">
              {weeks.map((col, weekIdx) => (
                <div key={weekIdx} className="flex flex-col gap-1.5">
                  {col.map((dateKey) => {
                    const entry = completionsByDate.get(dateKey);
                    const status = entry?.status;
                    const isFuture = dateKey > todayDateKey;
                    const isToday = dateKey === todayDateKey;
                    const isEditableToday =
                      !isArchived && isWithinBackdateWindow(dateKey, todayDateKey, 0);

                    const statusText = isFuture
                      ? "Upcoming"
                      : status === "done"
                      ? "Completed"
                      : status === "skipped"
                      ? "Skipped"
                      : "Not completed";
                    const label = `${formatDateKeyLabel(dateKey)}: ${statusText}`;

                    let cellStyle = { backgroundColor: "var(--hf-heat-0)" };
                    if (status === "done") {
                      cellStyle = { backgroundColor: "var(--hf-heat-3)" };
                    } else if (status === "skipped") {
                      cellStyle = {
                        backgroundColor: "var(--hf-skip-bg)",
                        border: "1px solid var(--hf-skip-text)",
                      };
                    } else if (isFuture) {
                      cellStyle = {
                        backgroundColor: "var(--hf-heat-0)",
                        opacity: 0.45,
                      };
                    }

                    const baseClass = `w-full aspect-square rounded-[4px] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
                      isToday ? "ring-1 ring-ink ring-offset-1" : ""
                    }`;

                    if (isEditableToday) {
                      return (
                        <button
                          key={dateKey}
                          type="button"
                          title={label}
                          aria-label={label}
                          style={cellStyle}
                          onClick={() => {
                            setNoteError("");
                            setNoteState({
                              dateKey,
                              status: entry?.status || "done",
                              note: entry?.note || "",
                            });
                          }}
                          className={`${baseClass} cursor-pointer hover:scale-110`}
                        />
                      );
                    }

                    return (
                      <div
                        key={dateKey}
                        title={label}
                        aria-label={label}
                        style={cellStyle}
                        className={baseClass}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </section>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted pt-0.5">
            <p className="truncate">
              <span className="font-medium text-ink">Minimum version:</span>{" "}
              <span>{habit.minVersion || "Not set"}</span>
            </p>
            {onOpenFullDetail && (
              <button
                type="button"
                onClick={() => onOpenFullDetail(habit._id)}
                className="min-h-[28px] px-2 py-1 rounded-lg text-xs font-medium text-accent-text hover:bg-accent-soft inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <FontAwesomeIcon icon={faCalendarDays} className="w-3 h-3" aria-hidden="true" />
                <span>Full calendar</span>
              </button>
            )}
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
