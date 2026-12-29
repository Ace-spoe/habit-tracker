import { useContext, useMemo, useState } from "react";
import { motion, MotionConfigContext, useReducedMotion } from "framer-motion";
import {
  Archive,
  ChevronDown,
  Flame,
  MessageSquare,
  Pencil,
  SkipForward,
  Trash2,
} from "lucide-react";
import CategoryIcon from "./CategoryIcon";
import { getColorLabel } from "./categoryConstants";
import { SkeletonCard } from "../../components/ui/Skeleton";
import {
  AnimatedCheckGlyph,
  HF_EASE,
  StreakCounter,
} from "../../components/ui/MotionPrimitives";
import {
  addDaysToDateKey,
  isWithinBackdateWindow,
  parseDateKeyParts,
} from "../../lib/dateKey";
import {
  canSkipHabit,
  formatScheduleLabel,
  formatStreakText,
  getPeriodProgressInfo,
  groupHabitsForToday,
} from "./scheduleUtils";

const DUE_PAGE_SIZE = 5;

// Shared xl+ ledger column tracks so the W-T-F-S-S-M-T header and all rows align identically
const WEEK_STRIP_COL = "xl:w-[220px] shrink-0";
const PRIMARY_ACTION_COL = "xl:w-[112px] shrink-0";
const SKIP_ACTION_COL = "xl:w-[70px] shrink-0";
const NOTE_ACTION_COL = "xl:w-[72px] shrink-0";
const UTILITY_ICONS_COL = "xl:w-[107px] shrink-0";

function PeriodProgressLabel({ progress }) {
  if (!progress) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-accent-text tabular-nums whitespace-nowrap shrink-0">
      {progress.symbol && <span aria-hidden="true">{progress.symbol}</span>}
      <span>{progress.label}</span>
      {progress.srSuffix && <span className="sr-only">{progress.srSuffix}</span>}
    </span>
  );
}

function buildRollingSevenDays(todayDateKey) {
  if (!todayDateKey || !parseDateKeyParts(todayDateKey)) return [];
  const days = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const dateKey = addDaysToDateKey(todayDateKey, offset);
    const parts = parseDateKeyParts(dateKey);
    const dt = parts
      ? new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0))
      : null;
    const shortWeekday = dt
      ? new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short" }).format(dt)
      : "";
    const dayNum = parts ? parts.day : "";
    days.push({
      dateKey,
      shortWeekday,
      dayNum,
      isToday: offset === 0,
    });
  }
  return days;
}

function WeekStrip({
  item,
  rollingDays,
  todayDateKey,
  completionsByHabitDate,
  isCompletedToday,
  isSkippedToday,
  shouldReduceMotion,
  actionTick,
  onToggleToday,
}) {
  if (!rollingDays.length) return null;

  return (
    <div
      className="flex items-center gap-1"
      aria-label={`7-day history for ${item.name}`}
    >
      {rollingDays.map((day) => {
        const isEditableToday = isWithinBackdateWindow(day.dateKey, todayDateKey, 0);
        const entry = completionsByHabitDate?.get(`${item._id}:${day.dateKey}`);
        const status = day.isToday
          ? isCompletedToday
            ? "done"
            : isSkippedToday
              ? "skipped"
              : "todo"
          : entry?.status || "empty";

        const baseClass =
          "w-7 h-7 min-w-[28px] min-h-[28px] rounded-full flex items-center justify-center text-xs font-medium shrink-0 tabular-nums";

        if (!isEditableToday) {
          if (status === "done") {
            return (
              <span
                key={day.dateKey}
                title={`${day.shortWeekday} ${day.dayNum}: Completed (read-only)`}
                className={`${baseClass} bg-accent-soft text-accent-text border border-accent-line`}
              >
                <span aria-hidden="true">✓</span>
              </span>
            );
          }
          if (status === "skipped") {
            return (
              <span
                key={day.dateKey}
                title={`${day.shortWeekday} ${day.dayNum}: Skipped (read-only)`}
                className={`${baseClass} bg-surface-elevated text-ink-muted border border-line`}
              >
                <span aria-hidden="true">»</span>
              </span>
            );
          }
          return (
            <span
              key={day.dateKey}
              title={`${day.shortWeekday} ${day.dayNum}: No check-in (read-only)`}
              className={`${baseClass} border border-dashed border-line text-ink-subtle`}
            >
              <span aria-hidden="true">—</span>
            </span>
          );
        }

        const todayStateLabel =
          status === "done"
            ? "completed"
            : status === "skipped"
              ? "skipped"
              : "not completed";

        return (
          <motion.button
            key={day.dateKey}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleToday();
            }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
            animate={
              shouldReduceMotion
                ? undefined
                : status === "done"
                  ? { scale: [0.94, 1.08, 1] }
                  : status === "skipped"
                    ? { x: [-3, 0] }
                    : { scale: 1 }
            }
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : status === "done"
                  ? { duration: 0.34, times: [0, 0.45, 1], ease: HF_EASE }
                  : { duration: 0.2, ease: HF_EASE }
            }
            aria-label={`Today status for ${item.name}: ${todayStateLabel}`}
            title={`Today (${day.shortWeekday} ${day.dayNum}): ${todayStateLabel}`}
            className={`${baseClass} cursor-pointer transition-colors ${
              status === "done"
                ? "bg-accent text-accent-ink border border-accent"
                : status === "skipped"
                  ? "bg-surface-elevated text-ink-muted border border-line-strong"
                  : "bg-surface border-2 border-accent-text text-ink hover:bg-accent-soft"
            }`}
          >
            {status === "done" ? (
              <AnimatedCheckGlyph
                status="done"
                triggerKey={actionTick}
                shouldReduceMotion={shouldReduceMotion}
              />
            ) : status === "skipped" ? (
              <AnimatedCheckGlyph
                status="skipped"
                triggerKey={actionTick}
                shouldReduceMotion={shouldReduceMotion}
              />
            ) : (
              <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-accent-text" />
            )}
          </motion.button>
        );
      })}
    </div>
  );
}

function HabitRow({
  item,
  sectionKey,
  viewMode,
  isSelected,
  rollingDays,
  todayDateKey,
  completionsByHabitDate,
  actionTick,
  onInspect,
  onSelect,
  onEdit,
  onArchive,
  onDelete,
  onToggleComplete,
  onSkip,
  onOpenNote,
}) {
  const prefersReduced = useReducedMotion();
  const motionConfig = useContext(MotionConfigContext);
  const shouldReduceMotion =
    Boolean(prefersReduced) || motionConfig?.reducedMotion === "always";
  const isCompletedToday = Boolean(item.doneToday);
  const isSkippedToday = Boolean(item.skippedToday);
  const showSkip = canSkipHabit(item) && !isCompletedToday && !isSkippedToday;
  const scheduleLabel = formatScheduleLabel(item.schedule);
  const streakText = formatStreakText(item);
  const periodProgress = getPeriodProgressInfo(item);
  const colorLabel = getColorLabel(item.color);
  const hasExplicitIcon = Boolean(item.icon || (item.category && item.category !== "Other"));
  const streakCount = item.currentStreak ?? item.streak ?? 0;

  const targetMet =
    item.periodProgress && item.periodProgress.completed >= item.periodProgress.target;

  function handleContainerClick(e) {
    if (e.target.closest("button, a, input, select, textarea")) return;
    if (onInspect) {
      onInspect(item._id);
    } else if (onSelect) {
      onSelect(item._id);
    }
  }

  const metaParts = [scheduleLabel];
  if (item.category || colorLabel) {
    metaParts.push(item.category || colorLabel);
  }
  if (sectionKey === "notToday") {
    metaParts.push(targetMet ? "Target met" : "Not scheduled today");
  }

  const checkButtonAria = isCompletedToday
    ? `Done for ${item.name}, click to undo`
    : isSkippedToday
      ? `Undo skip for ${item.name}`
      : `Mark done: ${item.name}`;

  if (viewMode === "card") {
    return (
      <article
        onClick={handleContainerClick}
        className={`rounded-xl p-4 bg-surface-elevated border transition-colors flex flex-col justify-between gap-4 cursor-pointer ${
          isSelected
            ? "border-accent-line ring-1 ring-accent-text/40"
            : "border-line hover:border-line-strong"
        }`}
      >
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              {(hasExplicitIcon || item.color) && (
                <div className="mt-1 shrink-0 flex items-center justify-center w-5 h-5">
                  {hasExplicitIcon ? (
                    <CategoryIcon
                      icon={item.icon}
                      category={item.category}
                      className="w-4 h-4 text-ink-muted"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                  )}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => onSelect(item._id)}
                  className="min-h-[24px] inline-flex items-center text-left text-sm font-medium text-ink hover:text-accent-text transition-colors line-clamp-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
                >
                  {item.name}
                </button>
                <p className="text-xs text-ink-muted mt-0.5 truncate tabular-nums">
                  {metaParts.join(" · ")}
                </p>
                {item.minVersion && (
                  <p className="text-xs text-ink-subtle mt-0.5 truncate">
                    Min: {item.minVersion}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onEdit(item)}
                aria-label={`Edit ${item.name}`}
                title={`Edit ${item.name}`}
                className="hf-control min-w-[32px] min-h-[32px] flex items-center justify-center text-ink-subtle hover:text-ink hover:bg-surface rounded-lg cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              </button>
              {onArchive && (
                <button
                  type="button"
                  onClick={() => onArchive(item)}
                  aria-label={`Archive ${item.name}`}
                  title={`Archive ${item.name}`}
                  className="hf-control min-w-[32px] min-h-[32px] flex items-center justify-center text-ink-subtle hover:text-ink hover:bg-surface rounded-lg cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onDelete(item._id)}
                aria-label={`Delete ${item.name}`}
                title={`Delete ${item.name}`}
                className="hf-control min-w-[32px] min-h-[32px] flex items-center justify-center text-ink-subtle hover:text-danger hover:bg-danger-soft rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-ink-subtle" strokeWidth={1.5} aria-hidden="true" />
              <StreakCounter
                value={streakCount}
                label={streakText}
                shouldReduceMotion={shouldReduceMotion}
              />
            </span>
            <PeriodProgressLabel progress={periodProgress} />
          </div>

          {isSkippedToday && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted">
              <span aria-hidden="true">»</span>
              <span>Skipped today</span>
            </span>
          )}
        </div>

        <div className="space-y-2.5 pt-3 border-t border-line">
          <WeekStrip
            item={item}
            rollingDays={rollingDays}
            todayDateKey={todayDateKey}
            completionsByHabitDate={completionsByHabitDate}
            isCompletedToday={isCompletedToday}
            isSkippedToday={isSkippedToday}
            shouldReduceMotion={shouldReduceMotion}
            actionTick={actionTick}
            onToggleToday={() => onToggleComplete(item)}
          />

          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              onClick={() => onToggleComplete(item)}
              aria-label={checkButtonAria}
              data-reduced-motion={shouldReduceMotion ? "true" : "false"}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
              animate={
                shouldReduceMotion
                  ? { scale: 1 }
                  : isCompletedToday
                    ? { scale: [0.97, 1.04, 1] }
                    : isSkippedToday
                      ? { x: [-3, 0] }
                      : { scale: 1 }
              }
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : isCompletedToday
                    ? { duration: 0.3, times: [0, 0.45, 1], ease: HF_EASE }
                    : { duration: 0.2, ease: HF_EASE }
              }
              className={`hf-control flex-1 min-h-[44px] px-3 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isCompletedToday
                  ? "bg-accent-soft text-accent-text border border-accent-line hover:bg-danger-soft hover:text-danger hover:border-danger-line"
                  : isSkippedToday
                    ? "bg-surface text-ink-muted border border-line hover:border-line-strong"
                    : "bg-accent hover:bg-accent-hover text-accent-ink border border-transparent"
              }`}
            >
              {isCompletedToday ? (
                <>
                  <AnimatedCheckGlyph
                    status="done"
                    triggerKey={actionTick}
                    shouldReduceMotion={shouldReduceMotion}
                  />
                  <span>Done</span>
                </>
              ) : isSkippedToday ? (
                <>
                  <AnimatedCheckGlyph
                    status="skipped"
                    triggerKey={actionTick}
                    shouldReduceMotion={shouldReduceMotion}
                  />
                  <span>Undo skip</span>
                </>
              ) : (
                <span>Mark done</span>
              )}
            </motion.button>

            {showSkip && (
              <button
                type="button"
                onClick={() => onSkip(item)}
                aria-label={`Skip ${item.name} today`}
                className="hf-control min-h-[40px] px-3 rounded-lg border border-line bg-surface hover:bg-surface-muted text-ink-muted hover:text-ink text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <SkipForward className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Skip</span>
              </button>
            )}

            {onOpenNote && (
              <button
                type="button"
                onClick={() => onOpenNote(item)}
                aria-label={`Add or edit note for ${item.name}`}
                className="hf-control min-h-[40px] px-2.5 rounded-lg border border-line bg-surface hover:bg-surface-muted text-ink-muted hover:text-ink text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Note</span>
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }

  // Calm hairline ledger row (List mode — default)
  return (
    <article
      onClick={handleContainerClick}
      className={`py-3.5 px-2 -mx-2 rounded-xl transition-colors flex flex-col xl:flex-row xl:items-center justify-between gap-3 cursor-pointer ${
        isSelected ? "bg-accent-soft/60" : "hover:bg-surface-elevated/60"
      }`}
    >
      {/* Left: Check dot + Habit Name + Quiet Meta */}
      <div className="flex items-start xl:items-center gap-3 min-w-0 flex-1">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            {item.color && (
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: item.color }}
              />
            )}
            <button
              type="button"
              onClick={() => onSelect(item._id)}
              className="min-h-[24px] inline-flex items-center text-left text-sm font-medium text-ink hover:text-accent-text transition-colors truncate rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
            >
              {item.name}
            </button>
            {isSkippedToday && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-surface-elevated border border-line text-ink-muted">
                <span aria-hidden="true">»</span>
                <span>Skipped today</span>
              </span>
            )}
            <PeriodProgressLabel progress={periodProgress} />
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted tabular-nums">
            <span>{metaParts.join(" · ")}</span>
            <span aria-hidden="true" className="text-line-strong">·</span>
            <span className="inline-flex items-center gap-1">
              <Flame className="w-3 h-3 text-ink-subtle" strokeWidth={1.5} aria-hidden="true" />
              <StreakCounter
                value={streakCount}
                label={streakText}
                shouldReduceMotion={shouldReduceMotion}
              />
            </span>
            {item.minVersion && (
              <>
                <span aria-hidden="true" className="text-line-strong">·</span>
                <span className="truncate text-ink-subtle">Min: {item.minVersion}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Right: 7-day strip + fixed-track right-aligned actions */}
      <div className="flex flex-wrap xl:flex-nowrap items-center gap-3 shrink-0">
        <div className={WEEK_STRIP_COL}>
          <WeekStrip
            item={item}
            rollingDays={rollingDays}
            todayDateKey={todayDateKey}
            completionsByHabitDate={completionsByHabitDate}
            isCompletedToday={isCompletedToday}
            isSkippedToday={isSkippedToday}
            shouldReduceMotion={shouldReduceMotion}
            actionTick={actionTick}
            onToggleToday={() => onToggleComplete(item)}
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className={PRIMARY_ACTION_COL}>
            <motion.button
              type="button"
              onClick={() => onToggleComplete(item)}
              aria-label={checkButtonAria}
              data-reduced-motion={shouldReduceMotion ? "true" : "false"}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
              animate={
                shouldReduceMotion
                  ? { scale: 1 }
                  : isCompletedToday
                    ? { scale: [0.97, 1.04, 1] }
                    : isSkippedToday
                      ? { x: [-3, 0] }
                      : { scale: 1 }
              }
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : isCompletedToday
                    ? { duration: 0.3, times: [0, 0.45, 1], ease: HF_EASE }
                    : { duration: 0.2, ease: HF_EASE }
              }
              className={`hf-control w-full min-h-[44px] min-w-[96px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isCompletedToday
                  ? "bg-accent-soft text-accent-text border border-accent-line hover:bg-danger-soft hover:text-danger hover:border-danger-line"
                  : isSkippedToday
                    ? "bg-surface-elevated text-ink-muted border border-line hover:border-line-strong"
                    : "bg-accent hover:bg-accent-hover text-accent-ink border border-transparent"
              }`}
            >
              {isCompletedToday ? (
                <>
                  <AnimatedCheckGlyph
                    status="done"
                    triggerKey={actionTick}
                    shouldReduceMotion={shouldReduceMotion}
                  />
                  <span>Done</span>
                </>
              ) : isSkippedToday ? (
                <>
                  <AnimatedCheckGlyph
                    status="skipped"
                    triggerKey={actionTick}
                    shouldReduceMotion={shouldReduceMotion}
                  />
                  <span>Undo skip</span>
                </>
              ) : (
                <span>Mark done</span>
              )}
            </motion.button>
          </div>

          {showSkip ? (
            <div className={SKIP_ACTION_COL}>
              <button
                type="button"
                onClick={() => onSkip(item)}
                aria-label={`Skip ${item.name} today`}
                className="hf-control w-full min-h-[36px] px-2.5 rounded-lg border border-line bg-surface hover:bg-surface-elevated text-ink-muted hover:text-ink text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <span aria-hidden="true">»</span>
                <span>Skip</span>
              </button>
            </div>
          ) : (
            <span
              data-slot="skip-spacer"
              aria-hidden="true"
              className={`hidden xl:block ${SKIP_ACTION_COL}`}
            />
          )}

          {onOpenNote && (
            <div className={NOTE_ACTION_COL}>
              <button
                type="button"
                onClick={() => onOpenNote(item)}
                aria-label={`Add or edit note for ${item.name}`}
                title={`Note for ${item.name}`}
                className="hf-control w-full min-w-[36px] min-h-[36px] rounded-lg border border-line bg-surface hover:bg-surface-elevated text-ink-muted hover:text-ink text-xs font-medium inline-flex items-center justify-center gap-1 px-2 cursor-pointer whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Note</span>
              </button>
            </div>
          )}

          <div className={`flex items-center justify-end gap-0.5 pl-1.5 border-l border-line ${UTILITY_ICONS_COL}`}>
            <button
              type="button"
              onClick={() => onEdit(item)}
              aria-label={`Edit ${item.name}`}
              title={`Edit ${item.name}`}
              className="hf-control min-w-[32px] min-h-[32px] flex items-center justify-center text-ink-subtle hover:text-ink hover:bg-surface-elevated rounded-lg cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            </button>
            {onArchive && (
              <button
                type="button"
                onClick={() => onArchive(item)}
                aria-label={`Archive ${item.name}`}
                title={`Archive ${item.name}`}
                className="hf-control min-w-[32px] min-h-[32px] flex items-center justify-center text-ink-subtle hover:text-ink hover:bg-surface-elevated rounded-lg cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onDelete(item._id)}
              aria-label={`Delete ${item.name}`}
              title={`Delete ${item.name}`}
              className="hf-control min-w-[32px] min-h-[32px] flex items-center justify-center text-ink-subtle hover:text-danger hover:bg-danger-soft rounded-lg cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function TodayView({
  habits,
  loading = false,
  todayDateKey,
  onSelectHabit,
  onInspectHabit,
  selectedHabitId = null,
  viewMode = "list",
  completionsByHabitDate = null,
  onEditHabit,
  onArchiveHabit,
  onDeleteHabit,
  onToggleComplete,
  onSkipHabit,
  onOpenNote,
}) {
  const [announcement, setAnnouncement] = useState("");
  const [actionTicks, setActionTicks] = useState({});
  const [completedOpen, setCompletedOpen] = useState(true);
  const [showNotScheduled, setShowNotScheduled] = useState(false);
  const [duePage, setDuePage] = useState(1);

  const rollingDays = useMemo(
    () => buildRollingSevenDays(todayDateKey),
    [todayDateKey]
  );

  function bumpTick(id) {
    setActionTicks((prev) => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
  }

  function handleToggleComplete(item) {
    bumpTick(item._id);
    if (item.doneToday) {
      setAnnouncement(`Undid completion for ${item.name}`);
    } else if (item.skippedToday) {
      setAnnouncement(`Undid skip for ${item.name}`);
    } else {
      setAnnouncement(`Marked ${item.name} as done`);
    }
    onToggleComplete(item);
  }

  function handleSkip(item) {
    bumpTick(item._id);
    setAnnouncement(`Skipped ${item.name} for today`);
    onSkipHabit(item);
  }

  const { dueToday, done, notToday } = groupHabitsForToday(habits, todayDateKey);

  if (loading) {
    return (
      <div
        className="grid grid-cols-1 md:grid-cols-2 gap-4"
        role="status"
        aria-label="Loading habits"
      >
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  const listLayoutClass =
    viewMode === "card"
      ? "grid grid-cols-1 md:grid-cols-2 gap-3"
      : "divide-y divide-line";

  function renderHabitList(items, sectionKey) {
    return (
      <div className={listLayoutClass}>
        {items.map((item) => (
          <HabitRow
            key={item._id}
            item={item}
            sectionKey={sectionKey}
            viewMode={viewMode}
            isSelected={selectedHabitId === item._id}
            rollingDays={rollingDays}
            todayDateKey={todayDateKey}
            completionsByHabitDate={completionsByHabitDate}
            actionTick={actionTicks[item._id] || 0}
            onInspect={onInspectHabit}
            onSelect={onSelectHabit}
            onEdit={onEditHabit}
            onArchive={onArchiveHabit}
            onDelete={onDeleteHabit}
            onToggleComplete={handleToggleComplete}
            onSkip={handleSkip}
            onOpenNote={onOpenNote}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      {/* Due Today */}
      <section aria-labelledby="today-due-heading" className="space-y-2">
        <div className="flex items-center justify-between gap-2 pb-1">
          <div className="flex items-center gap-2">
            <h2
              id="today-due-heading"
              className="text-sm font-medium text-ink"
            >
              Due today
            </h2>
            <span className="text-xs font-medium text-ink-subtle tabular-nums">
              {dueToday.length}
            </span>
          </div>

          {viewMode === "list" && rollingDays.length > 0 && (
            <div
              aria-hidden="true"
              className="hidden xl:flex items-center gap-3 shrink-0"
            >
              <div className={`flex items-center gap-1 text-xs text-ink-subtle tabular-nums ${WEEK_STRIP_COL}`}>
                {rollingDays.map((day) => (
                  <div
                    key={day.dateKey}
                    className={`w-7 text-center leading-tight ${
                      day.isToday ? "text-accent-text font-medium" : ""
                    }`}
                  >
                    <div>{day.shortWeekday.slice(0, 1)}</div>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className={PRIMARY_ACTION_COL} />
                <span className={SKIP_ACTION_COL} />
                {onOpenNote && <span className={NOTE_ACTION_COL} />}
                <span className={`pl-1.5 border-l border-transparent ${UTILITY_ICONS_COL}`} />
              </div>
            </div>
          )}
        </div>

        {dueToday.length === 0 ? (
          <p className="text-xs sm:text-sm text-ink-muted bg-surface-elevated border border-line rounded-xl px-4 py-3">
            Nothing left due today
          </p>
        ) : (
          (() => {
            const totalDuePages = Math.max(1, Math.ceil(dueToday.length / DUE_PAGE_SIZE));
            const safeDuePage = Math.min(duePage, totalDuePages);
            const startIdx = (safeDuePage - 1) * DUE_PAGE_SIZE;
            const paginatedDueToday = dueToday.slice(startIdx, startIdx + DUE_PAGE_SIZE);

            return (
              <>
                {renderHabitList(paginatedDueToday, "dueToday")}
                {totalDuePages > 1 && (
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-line text-xs">
                    <button
                      type="button"
                      disabled={safeDuePage <= 1}
                      onClick={() => setDuePage((prev) => Math.max(1, prev - 1))}
                      className="hf-control min-h-[36px] px-3 rounded-lg bg-surface-elevated border border-line text-ink-muted hover:text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      Prev
                    </button>
                    <span className="text-ink-muted font-medium tabular-nums">
                      Page {safeDuePage} of {totalDuePages}
                    </span>
                    <button
                      type="button"
                      disabled={safeDuePage >= totalDuePages}
                      onClick={() =>
                        setDuePage((prev) => Math.min(totalDuePages, prev + 1))
                      }
                      className="hf-control min-h-[36px] px-3 rounded-lg bg-surface-elevated border border-line text-ink-muted hover:text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            );
          })()
        )}
      </section>

      {/* Completed Today (Collapsible Accordion) */}
      <section aria-labelledby="today-completed-heading" className="space-y-2 pt-2 border-t border-line">
        <button
          type="button"
          aria-expanded={completedOpen}
          aria-controls="today-completed-panel"
          onClick={() => setCompletedOpen((prev) => !prev)}
          className="w-full min-h-[40px] flex items-center justify-between gap-2 py-2 rounded-lg text-ink hover:text-accent-text transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <h2
              id="today-completed-heading"
              className="text-sm font-medium"
            >
              Completed today
            </h2>
            <span className="text-xs font-medium text-ink-subtle tabular-nums">
              {done.length}
            </span>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-ink-muted transition-transform duration-200 ${
              completedOpen ? "rotate-180" : ""
            }`}
            strokeWidth={1.5}
            aria-hidden="true"
          />
        </button>

        {completedOpen && (
          <div id="today-completed-panel">
            {done.length === 0 ? (
              <p className="text-xs sm:text-sm text-ink-muted bg-surface-elevated border border-line rounded-xl px-4 py-3">
                No habits completed or skipped yet today
              </p>
            ) : (
              renderHabitList(done, "done")
            )}
          </div>
        )}
      </section>

      {/* Not Scheduled Today (Hidden behind toggle by default) */}
      {notToday.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-line">
          <button
            type="button"
            aria-expanded={showNotScheduled}
            aria-controls="today-not-scheduled-panel"
            onClick={() => setShowNotScheduled((prev) => !prev)}
            className="w-full min-h-[40px] py-2 rounded-lg text-xs font-medium text-ink-muted hover:text-ink flex items-center justify-between gap-2 transition-colors cursor-pointer"
          >
            <span className="tabular-nums">
              {showNotScheduled
                ? `Hide ${notToday.length} ${
                    notToday.length === 1 ? "habit" : "habits"
                  } not scheduled today`
                : `Show ${notToday.length} ${
                    notToday.length === 1 ? "habit" : "habits"
                  } not scheduled today`}
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                showNotScheduled ? "rotate-180" : ""
              }`}
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </button>

          {showNotScheduled && (
            <section
              id="today-not-scheduled-panel"
              aria-labelledby="today-not-today-heading"
              className="space-y-2"
            >
              <div className="flex items-center gap-2">
                <h2
                  id="today-not-today-heading"
                  className="text-sm font-medium text-ink"
                >
                  Not scheduled today
                </h2>
                <span className="text-xs font-medium text-ink-subtle tabular-nums">
                  {notToday.length}
                </span>
              </div>
              {renderHabitList(notToday, "notToday")}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
