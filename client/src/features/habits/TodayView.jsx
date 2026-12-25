import { useMemo, useState } from "react";
import { motion, MotionConfigContext, useReducedMotion } from "framer-motion";
import { useContext } from "react";
import CategoryIcon from "./CategoryIcon";
import { getColorLabel } from "./categoryConstants";
import { SkeletonCard } from "../../components/ui/Skeleton";
import {
  addDaysToDateKey,
  isWithinBackdateWindow,
  parseDateKeyParts,
} from "../../lib/dateKey";
import {
  canSkipHabit,
  formatPeriodProgressText,
  formatScheduleLabel,
  formatStreakText,
  groupHabitsForToday,
} from "./scheduleUtils";

const DUE_PAGE_SIZE = 5;

const ChevronDownIcon = ({ rotated = false }) => (
  <svg
    className={`w-4 h-4 transition-transform duration-200 ${rotated ? "rotate-180" : ""}`}
    aria-hidden="true"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={2}
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
  </svg>
);

const PencilIcon = () => (
  <svg className="w-4 h-4" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
  </svg>
);

const TrashIcon = () => (
  <svg className="w-4 h-4" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
  </svg>
);

const CheckIcon = () => (
  <svg className="w-4 h-4" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </svg>
);

const SkipIcon = () => (
  <svg className="w-4 h-4" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7M5 5l7 7-7 7" />
  </svg>
);

const NoteIcon = () => (
  <svg className="w-4 h-4" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M7 8h10M7 12h6m-8 8l4-4h10a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
  </svg>
);

const FlameIcon = () => (
  <svg className="w-4 h-4 text-warning fill-current" aria-hidden="true" viewBox="0 0 24 24">
    <path d="M12 23c-4.97 0-9-3.58-9-8 0-4.19 3.02-7.58 6.16-10.97C9.7 3.46 10.3 2.82 11 2c.38 1.13 1.05 2.21 2.02 3.18C14.75 6.91 17 8.84 17 12c0 .34-.03.67-.08 1-.39-1.25-1.34-2.25-2.58-2.71-1.32-.49-2.71.07-3.32 1.25-.42.82-.32 1.83.25 2.54.43.53 1.07.82 1.73.82.34 0 .68-.08 1-.24.78-.39 1.22-1.25 1.05-2.11C16.82 13.91 18 15.34 18 17c0 3.31-2.69 6-6 6z" />
  </svg>
);

const ArchiveIcon = () => (
  <svg className="w-4 h-4" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
  </svg>
);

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
  animateToday,
  onToggleToday,
}) {
  if (!rollingDays.length) return null;

  return (
    <div
      className="flex items-center gap-1.5"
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
          "w-7 h-7 min-w-[28px] min-h-[28px] rounded-full flex items-center justify-center text-xs font-semibold shrink-0";

        if (!isEditableToday) {
          if (status === "done") {
            return (
              <span
                key={day.dateKey}
                title={`${day.shortWeekday} ${day.dayNum}: Completed (read-only)`}
                className={`${baseClass} bg-accent-soft text-accent-soft-ink border border-accent-line/60`}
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
                className={`${baseClass} bg-warning-soft text-warning border border-warning-line/60`}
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

        const popClass = animateToday ? "hf-animate-pop" : "";
        const todayStateLabel =
          status === "done"
            ? "completed"
            : status === "skipped"
            ? "skipped"
            : "not completed";

        return (
          <button
            key={day.dateKey}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleToday();
            }}
            aria-label={`Today status for ${item.name}: ${todayStateLabel}`}
            title={`Today (${day.shortWeekday} ${day.dayNum}): ${todayStateLabel}`}
            className={`hf-btn-lively ${baseClass} ${popClass} cursor-pointer ${
              status === "done"
                ? "bg-accent text-accent-ink"
                : status === "skipped"
                ? "bg-warning-soft text-warning border border-warning-line"
                : "bg-surface border-2 border-accent-text text-ink hover:bg-accent-soft"
            }`}
          >
            {status === "done" ? (
              <span aria-hidden="true">✓</span>
            ) : status === "skipped" ? (
              <span aria-hidden="true">»</span>
            ) : (
              <span aria-hidden="true" className="w-2 h-2 rounded-full bg-accent-text" />
            )}
          </button>
        );
      })}
    </div>
  );
}

function HabitCard({
  item,
  sectionKey,
  viewMode,
  isSelected,
  rollingDays,
  todayDateKey,
  completionsByHabitDate,
  animateToday,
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
  const progressText = formatPeriodProgressText(item);
  const colorLabel = getColorLabel(item.color);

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

  return (
    <article
      onClick={handleContainerClick}
      style={
        item.color
          ? { borderTopColor: item.color, borderTopWidth: "3px" }
          : undefined
      }
      className={`hf-nested-card rounded-2xl p-4 sm:p-5 transition-colors flex flex-col justify-between gap-3.5 ${
        isSelected
          ? "ring-2 ring-accent-text/70 border-accent-line"
          : "hover:border-accent-line"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div
            aria-hidden="true"
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-accent-soft text-accent-soft-ink border border-accent-line/60 mt-0.5"
            style={
              item.color
                ? { backgroundColor: `${item.color}20`, color: item.color }
                : undefined
            }
          >
            <CategoryIcon
              icon={item.icon}
              category={item.category || "Other"}
              className="w-4 h-4"
            />
          </div>

          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide text-accent-text bg-accent-soft border border-accent-line">
                {scheduleLabel}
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
              {isSkippedToday && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-warning bg-warning-soft border border-warning-line">
                  <SkipIcon />
                  Skipped today
                </span>
              )}
              {sectionKey === "notToday" && (
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-ink-muted bg-surface border border-line">
                  {targetMet ? "Target met" : "Not scheduled today"}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSelect(item._id)}
              className="text-left min-h-[24px] text-sm leading-5 sm:text-base font-medium sm:font-bold text-ink hover:text-accent-text transition-colors line-clamp-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 cursor-pointer"
            >
              {item.name}
            </button>
            {item.minVersion && (
              <p className="text-xs text-ink-subtle line-clamp-1">
                Min: {item.minVersion}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onEdit(item)}
            aria-label={`Edit ${item.name}`}
            title={`Edit ${item.name}`}
            className="hf-btn-lively min-w-[36px] min-h-[36px] p-2 flex items-center justify-center text-ink-subtle hover:text-accent-text hover:bg-surface rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
          >
            <PencilIcon />
          </button>
          {onArchive && (
            <button
              type="button"
              onClick={() => onArchive(item)}
              aria-label={`Archive ${item.name}`}
              title={`Archive ${item.name}`}
              className="hf-btn-lively min-w-[36px] min-h-[36px] p-2 flex items-center justify-center text-ink-subtle hover:text-warning hover:bg-warning-soft rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
            >
              <ArchiveIcon />
            </button>
          )}
          <button
            type="button"
            onClick={() => onDelete(item._id)}
            aria-label={`Delete ${item.name}`}
            title={`Delete ${item.name}`}
            className="hf-btn-lively min-w-[36px] min-h-[36px] p-2 flex items-center justify-center text-ink-subtle hover:text-danger hover:bg-danger-soft rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
          >
            <TrashIcon />
          </button>
        </div>
      </div>

      {/* Streak + 7-day rolling strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2.5 text-xs font-semibold text-ink-muted bg-surface/80 p-2.5 rounded-xl border border-border-subtle ${
          viewMode === "card" ? "flex-col items-stretch sm:flex-row sm:items-center" : ""
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5">
            <FlameIcon />
            <span>{streakText}</span>
          </span>
          {progressText && (
            <span className="text-[11px] font-bold text-accent-text bg-accent-soft px-2 py-0.5 rounded-md border border-accent-line">
              {progressText}
            </span>
          )}
        </div>

        <WeekStrip
          item={item}
          rollingDays={rollingDays}
          todayDateKey={todayDateKey}
          completionsByHabitDate={completionsByHabitDate}
          isCompletedToday={isCompletedToday}
          isSkippedToday={isSkippedToday}
          animateToday={animateToday && !shouldReduceMotion}
          onToggleToday={() => onToggleComplete(item)}
        />
      </div>

      {/* Primary Today Action Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <motion.button
          type="button"
          onClick={() => onToggleComplete(item)}
          data-reduced-motion={shouldReduceMotion ? "true" : "false"}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
          animate={
            shouldReduceMotion
              ? { scale: 1 }
              : { scale: isCompletedToday ? [1, 1.03, 1] : 1 }
          }
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: 0.22, ease: "easeOut" }
          }
          className={`hf-btn-lively flex-1 min-w-[140px] min-h-[44px] py-2.5 px-4 rounded-xl font-semibold sm:font-bold text-sm sm:text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer ${
            isCompletedToday
              ? "bg-accent-soft text-accent-text border border-accent-line hover:bg-danger-soft hover:text-danger hover:border-danger-line"
              : isSkippedToday
              ? "bg-warning-soft text-warning border border-warning-line hover:bg-surface"
              : "bg-accent hover:bg-accent-hover text-accent-ink shadow-sm"
          }`}
        >
          {isCompletedToday ? (
            <>
              <CheckIcon />
              <span>Done Today (Click to Undo)</span>
            </>
          ) : isSkippedToday ? (
            <>
              <SkipIcon />
              <span>Undo Skip</span>
            </>
          ) : (
            <span>Complete Today</span>
          )}
        </motion.button>

        {showSkip && (
          <button
            type="button"
            onClick={() => onSkip(item)}
            aria-label={`Skip ${item.name} today`}
            className="hf-btn-lively min-h-[44px] px-3.5 py-2.5 rounded-xl border border-line bg-surface hover:bg-warning-soft hover:border-warning-line text-ink-muted hover:text-warning font-semibold text-sm sm:text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <SkipIcon />
            <span>Skip</span>
          </button>
        )}

        {onOpenNote && (
          <button
            type="button"
            onClick={() => onOpenNote(item)}
            aria-label={`Add or edit note for ${item.name}`}
            className="hf-btn-lively min-h-[44px] px-3 py-2.5 rounded-xl border border-line bg-surface hover:bg-accent-soft hover:border-accent-line text-ink-muted hover:text-accent-text font-semibold text-sm sm:text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <NoteIcon />
            <span>Note</span>
          </button>
        )}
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
  const [lastAnimatedHabitId, setLastAnimatedHabitId] = useState(null);
  const [completedOpen, setCompletedOpen] = useState(true);
  const [showNotScheduled, setShowNotScheduled] = useState(false);
  const [duePage, setDuePage] = useState(1);

  const rollingDays = useMemo(
    () => buildRollingSevenDays(todayDateKey),
    [todayDateKey]
  );

  function handleToggleComplete(item) {
    setLastAnimatedHabitId(item._id);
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
    setLastAnimatedHabitId(item._id);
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
      ? "grid grid-cols-1 md:grid-cols-2 gap-3.5"
      : "space-y-3";

  function renderHabitList(items, sectionKey) {
    return (
      <div className={listLayoutClass}>
        {items.map((item) => (
          <HabitCard
            key={item._id}
            item={item}
            sectionKey={sectionKey}
            viewMode={viewMode}
            isSelected={selectedHabitId === item._id}
            rollingDays={rollingDays}
            todayDateKey={todayDateKey}
            completionsByHabitDate={completionsByHabitDate}
            animateToday={lastAnimatedHabitId === item._id}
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

      {/* 7-day rolling column header in List mode */}
      {viewMode === "list" && rollingDays.length > 0 && (
        <div
          aria-hidden="true"
          className="hidden sm:flex items-center justify-end gap-1.5 px-7 text-[11px] font-medium text-ink-muted"
        >
          {rollingDays.map((day) => (
            <div
              key={day.dateKey}
              className={`w-7 text-center leading-tight ${
                day.isToday ? "text-accent-text font-semibold" : ""
              }`}
            >
              <div>{day.shortWeekday}</div>
              <div>{day.dayNum}</div>
            </div>
          ))}
        </div>
      )}

      {/* Due Today (Expanded at top) */}
      <section aria-labelledby="today-due-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2
            id="today-due-heading"
            className="text-sm sm:text-xs font-semibold sm:font-extrabold sm:uppercase sm:tracking-wider text-ink sm:text-ink-muted"
          >
            Due Today
          </h2>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold hf-nested-card text-ink-muted">
            {dueToday.length}
          </span>
        </div>

        {dueToday.length === 0 ? (
          <p className="text-xs text-ink-subtle hf-nested-card rounded-xl px-4 py-3">
            Nothing left due today.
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
                  <div className="flex items-center justify-between gap-2 pt-2 text-xs">
                    <button
                      type="button"
                      disabled={safeDuePage <= 1}
                      onClick={() => setDuePage((prev) => Math.max(1, prev - 1))}
                      className="min-h-[36px] px-3 rounded-xl hf-nested-card text-ink-muted hover:text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
                    >
                      Prev
                    </button>
                    <span className="text-ink-muted font-medium">
                      Page {safeDuePage} of {totalDuePages}
                    </span>
                    <button
                      type="button"
                      disabled={safeDuePage >= totalDuePages}
                      onClick={() =>
                        setDuePage((prev) => Math.min(totalDuePages, prev + 1))
                      }
                      className="min-h-[36px] px-3 rounded-xl hf-nested-card text-ink-muted hover:text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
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
      <section aria-labelledby="today-completed-heading" className="space-y-3">
        <button
          type="button"
          aria-expanded={completedOpen}
          aria-controls="today-completed-panel"
          onClick={() => setCompletedOpen((prev) => !prev)}
          className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl hf-nested-card hover:border-accent-line transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <h2
              id="today-completed-heading"
              className="text-sm sm:text-xs font-semibold sm:font-extrabold sm:uppercase sm:tracking-wider text-ink sm:text-ink-muted"
            >
              Completed Today
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-surface border border-line text-ink-muted">
              {done.length}
            </span>
          </div>
          <ChevronDownIcon rotated={completedOpen} />
        </button>

        {completedOpen && (
          <div id="today-completed-panel">
            {done.length === 0 ? (
              <p className="text-xs text-ink-subtle hf-nested-card rounded-xl px-4 py-3">
                No habits completed or skipped yet today.
              </p>
            ) : (
              renderHabitList(done, "done")
            )}
          </div>
        )}
      </section>

      {/* Not Scheduled Today (Hidden behind toggle by default) */}
      {notToday.length > 0 && (
        <div className="space-y-3 pt-1">
          <button
            type="button"
            aria-expanded={showNotScheduled}
            aria-controls="today-not-scheduled-panel"
            onClick={() => setShowNotScheduled((prev) => !prev)}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl hf-nested-card hover:border-accent-line text-sm sm:text-xs font-semibold text-ink-muted hover:text-ink flex items-center justify-between gap-2 transition-colors cursor-pointer"
          >
            <span>
              {showNotScheduled
                ? `Hide ${notToday.length} ${
                    notToday.length === 1 ? "habit" : "habits"
                  } not scheduled today`
                : `Show ${notToday.length} ${
                    notToday.length === 1 ? "habit" : "habits"
                  } not scheduled today`}
            </span>
            <ChevronDownIcon rotated={showNotScheduled} />
          </button>

          {showNotScheduled && (
            <section
              id="today-not-scheduled-panel"
              aria-labelledby="today-not-today-heading"
              className="space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2
                  id="today-not-today-heading"
                  className="text-sm sm:text-xs font-semibold sm:font-extrabold sm:uppercase sm:tracking-wider text-ink sm:text-ink-muted"
                >
                  Not Scheduled Today
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold hf-nested-card text-ink-muted">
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
