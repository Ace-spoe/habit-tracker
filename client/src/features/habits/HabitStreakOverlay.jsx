import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { CalendarDays, Flame, X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "../../components/ui/Dialog";
import { HF_EASE } from "../../components/ui/MotionPrimitives";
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
  const prefersReduced = useReducedMotion();
  const timeZone = user?.timezone || "UTC";
  const todayDateKey = getTodayDateKey(timeZone);
  const [noteState, setNoteState] = useState(null);
  const [noteError, setNoteError] = useState("");
  const [inspectedLabel, setInspectedLabel] = useState("");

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
  const hasExplicitIcon = Boolean(
    habit.icon || (habit.category && habit.category !== "Other")
  );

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
          className="bg-surface border border-line w-[calc(100%-1.5rem)] max-w-[440px] p-5 max-h-[92vh] overflow-y-auto space-y-4 rounded-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {hasExplicitIcon ? (
                <div
                  aria-hidden="true"
                  className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-surface-elevated border border-border-subtle text-ink-muted"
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
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: habit.color }}
                />
              ) : null}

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
                className="hf-control min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-surface-elevated border border-line text-ink-muted hover:text-ink cursor-pointer shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-surface"
              >
                <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </DialogClose>
          </div>

          {/* 3-Column Stat Grid (calm neutral hierarchy, accent only on Rate) */}
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-surface-elevated border border-border-subtle rounded-xl p-3 text-center">
              <p className="text-xs text-ink-muted mb-0.5">Current</p>
              <p className="text-sm sm:text-base font-semibold text-ink tabular-nums inline-flex items-center justify-center gap-1">
                <Flame className="w-3.5 h-3.5 text-ink-subtle" strokeWidth={1.5} aria-hidden="true" />
                <span>
                  {currentStreak} {formatStreakUnit(schedule, currentStreak)}
                </span>
              </p>
            </div>

            <div className="bg-surface-elevated border border-border-subtle rounded-xl p-3 text-center">
              <p className="text-xs text-ink-muted mb-0.5">Best</p>
              <p className="text-sm sm:text-base font-semibold text-ink tabular-nums">
                {bestStreak} {formatStreakUnit(schedule, bestStreak)}
              </p>
            </div>

            <div className="bg-surface-elevated border border-border-subtle rounded-xl p-3 text-center">
              <p className="text-xs text-ink-muted mb-0.5">Rate</p>
              <p className="text-sm sm:text-base font-semibold text-accent-text tabular-nums">
                {isLoading ? "…" : `${monthlyRate}%`}
              </p>
            </div>
          </div>

          {/* Streak Board (12 Weeks) with quick column stagger */}
          <section
            aria-label="Streak Board (12 Weeks)"
            className="bg-surface-elevated border border-border-subtle rounded-xl p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <h3 className="font-medium text-ink">
                Streak Board (12 Weeks)
              </h3>
              <div
                className="flex items-center gap-1 text-xs text-ink-subtle shrink-0"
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
                <motion.div
                  key={weekIdx}
                  initial={prefersReduced ? false : { opacity: 0.25, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={
                    prefersReduced
                      ? { duration: 0 }
                      : {
                          duration: 0.22,
                          delay: Math.min(weekIdx * 0.02, 0.22),
                          ease: HF_EASE,
                        }
                  }
                  className="flex flex-col gap-1.5"
                >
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
                        border: "1px solid var(--hf-line-strong)",
                      };
                    } else if (isFuture) {
                      cellStyle = {
                        backgroundColor: "var(--hf-heat-0)",
                        opacity: 0.45,
                      };
                    }

                    const baseClass = `w-full aspect-square rounded-[4px] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
                      isToday ? "ring-1 ring-ink ring-offset-1 ring-offset-surface-elevated" : ""
                    }`;

                    if (isEditableToday) {
                      return (
                        <button
                          key={dateKey}
                          type="button"
                          title={label}
                          aria-label={label}
                          style={cellStyle}
                          onMouseEnter={() => setInspectedLabel(label)}
                          onFocus={() => setInspectedLabel(label)}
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
                        onMouseEnter={() => setInspectedLabel(label)}
                        className={baseClass}
                      />
                    );
                  })}
                </motion.div>
              ))}
            </div>

            {inspectedLabel && (
              <p className="text-xs text-ink-muted tabular-nums pt-1 border-t border-border-subtle">
                {inspectedLabel}
              </p>
            )}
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
                className="hf-control min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium text-accent-text hover:bg-accent-soft inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <CalendarDays className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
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
