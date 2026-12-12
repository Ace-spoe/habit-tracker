import { useId, useState } from "react";
import CategoryIcon from "./CategoryIcon";
import { getColorLabel } from "./categoryConstants";
import {
  canSkipHabit,
  formatPeriodProgressText,
  formatScheduleLabel,
  formatStreakText,
  groupHabitsForToday,
} from "./scheduleUtils";

const PlusIcon = () => (
  <svg className="w-4 h-4" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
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
  <svg className="w-4 h-4 text-orange-500 fill-orange-500" aria-hidden="true" viewBox="0 0 24 24">
    <path d="M12 23c-4.97 0-9-3.58-9-8 0-4.19 3.02-7.58 6.16-10.97C9.7 3.46 10.3 2.82 11 2c.38 1.13 1.05 2.21 2.02 3.18C14.75 6.91 17 8.84 17 12c0 .34-.03.67-.08 1-.39-1.25-1.34-2.25-2.58-2.71-1.32-.49-2.71.07-3.32 1.25-.42.82-.32 1.83.25 2.54.43.53 1.07.82 1.73.82.34 0 .68-.08 1-.24.78-.39 1.22-1.25 1.05-2.11C16.82 13.91 18 15.34 18 17c0 3.31-2.69 6-6 6z" />
  </svg>
);

const ArchiveIcon = () => (
  <svg className="w-4 h-4" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
  </svg>
);

function HabitCard({
  item,
  sectionKey,
  onSelect,
  onEdit,
  onArchive,
  onDelete,
  onToggleComplete,
  onSkip,
  onOpenNote,
}) {
  const isCompletedToday = Boolean(item.doneToday);
  const isSkippedToday = Boolean(item.skippedToday);
  const showSkip = canSkipHabit(item) && !isCompletedToday && !isSkippedToday;
  const scheduleLabel = formatScheduleLabel(item.schedule);
  const streakText = formatStreakText(item);
  const progressText = formatPeriodProgressText(item);
  const colorLabel = getColorLabel(item.color);

  const targetMet =
    item.periodProgress && item.periodProgress.completed >= item.periodProgress.target;

  return (
    <article
      style={item.color ? { borderTopColor: item.color, borderTopWidth: "3px" } : undefined}
      className="bg-white rounded-2xl p-5 shadow-lg shadow-teal-900/5 border border-slate-100/80 hover:border-teal-200 transition-colors flex flex-col justify-between gap-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide text-teal-800 bg-teal-50 border border-teal-200/80">
              {scheduleLabel}
            </span>
            {(item.category || colorLabel) && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-slate-700 bg-slate-50 border border-slate-200">
                {item.color && (
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                )}
                <CategoryIcon category={item.category || "Other"} className="w-3 h-3 shrink-0" />
                <span>{item.category || colorLabel}</span>
              </span>
            )}
            {isSkippedToday && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200">
                <SkipIcon />
                Skipped today
              </span>
            )}
            {sectionKey === "notToday" && (
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-slate-600 bg-slate-100 border border-slate-200">
                {targetMet ? "Target met" : "Not scheduled today"}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelect(item._id)}
            className="text-left min-h-[24px] text-base font-bold text-slate-900 hover:text-teal-700 transition-colors line-clamp-1 focus:outline-none focus:underline"
          >
            {item.name}
          </button>
          {item.minVersion && (
            <p className="text-xs text-slate-500 line-clamp-1">
              Min: {item.minVersion}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onEdit(item)}
            aria-label={`Edit ${item.name}`}
            title={`Edit ${item.name}`}
            className="min-w-[36px] min-h-[36px] p-2 flex items-center justify-center text-slate-500 hover:text-teal-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <PencilIcon />
          </button>
          {onArchive && (
            <button
              type="button"
              onClick={() => onArchive(item)}
              aria-label={`Archive ${item.name}`}
              title={`Archive ${item.name}`}
              className="min-w-[36px] min-h-[36px] p-2 flex items-center justify-center text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors"
            >
              <ArchiveIcon />
            </button>
          )}
          <button
            type="button"
            onClick={() => onDelete(item._id)}
            aria-label={`Delete ${item.name}`}
            title={`Delete ${item.name}`}
            className="min-w-[36px] min-h-[36px] p-2 flex items-center justify-center text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
          >
            <TrashIcon />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
        <span className="inline-flex items-center gap-1.5">
          <FlameIcon />
          <span>{streakText}</span>
        </span>
        {progressText && (
          <span className="text-[11px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200/70">
            {progressText}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onToggleComplete(item)}
          className={`flex-1 min-h-[44px] py-2.5 px-4 rounded-xl font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer ${
            isCompletedToday
              ? "bg-teal-50 text-teal-800 border border-teal-300 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300"
              : isSkippedToday
              ? "bg-amber-50 text-amber-900 border border-amber-300 hover:bg-slate-100"
              : "bg-teal-400 hover:bg-teal-500 text-slate-950 shadow-sm"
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
        </button>

        {showSkip && (
          <button
            type="button"
            onClick={() => onSkip(item)}
            aria-label={`Skip ${item.name} today`}
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-amber-50 hover:border-amber-300 text-slate-700 hover:text-amber-900 font-semibold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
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
            className="min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-teal-50 hover:border-teal-300 text-slate-700 hover:text-teal-900 font-semibold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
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
  todayDateKey,
  onQuickAdd,
  isQuickAdding = false,
  onSelectHabit,
  onEditHabit,
  onArchiveHabit,
  onDeleteHabit,
  onToggleComplete,
  onSkipHabit,
  onOpenNote,
}) {
  const [quickName, setQuickName] = useState("");
  const [quickError, setQuickError] = useState("");
  const quickInputId = useId();
  const quickErrorId = useId();

  const { dueToday, done, notToday } = groupHabitsForToday(habits, todayDateKey);

  async function handleQuickAddSubmit(e) {
    e.preventDefault();
    const trimmed = quickName.trim();
    if (trimmed.length < 2) {
      setQuickError("Enter at least 2 characters to quick add a habit");
      return;
    }
    setQuickError("");
    try {
      await onQuickAdd(trimmed);
      setQuickName("");
    } catch (error) {
      setQuickError(error?.message || "Failed to add habit");
    }
  }

  const sections = [
    {
      key: "dueToday",
      title: "Due today",
      headingId: "today-due-heading",
      items: dueToday,
      emptyText: "Nothing left due today.",
    },
    {
      key: "done",
      title: "Done",
      headingId: "today-done-heading",
      items: done,
      emptyText: "No habits completed or skipped yet today.",
    },
    {
      key: "notToday",
      title: "Not today",
      headingId: "today-not-today-heading",
      items: notToday,
      emptyText: "All habits are scheduled for today.",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Quick Add */}
      <form
        onSubmit={handleQuickAddSubmit}
        noValidate
        className="bg-white rounded-2xl p-4 shadow-sm border border-teal-100/80"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1">
            <label htmlFor={quickInputId} className="sr-only">
              Quick add habit
            </label>
            <input
              id={quickInputId}
              type="text"
              placeholder="Quick add a daily habit..."
              value={quickName}
              aria-invalid={Boolean(quickError)}
              aria-describedby={quickError ? quickErrorId : undefined}
              onChange={(e) => {
                setQuickName(e.target.value);
                if (quickError) setQuickError("");
              }}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>
          <button
            type="submit"
            disabled={isQuickAdding}
            className="min-h-[44px] px-5 py-2.5 bg-teal-400 hover:bg-teal-500 disabled:opacity-60 text-slate-950 font-bold text-xs rounded-xl transition-colors inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <PlusIcon />
            <span>{isQuickAdding ? "Adding..." : "Quick Add"}</span>
          </button>
        </div>
        {quickError && (
          <p id={quickErrorId} role="alert" className="mt-2 text-xs font-medium text-rose-600">
            {quickError}
          </p>
        )}
      </form>

      {/* Grouped Sections */}
      {sections.map((section) => (
        <section
          key={section.key}
          aria-labelledby={section.headingId}
          className="space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2
              id={section.headingId}
              className="text-sm font-extrabold uppercase tracking-wider text-slate-700"
            >
              {section.title}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-white text-slate-700 border border-slate-200">
              {section.items.length}
            </span>
          </div>

          {section.items.length === 0 ? (
            <p className="text-xs text-slate-500 bg-white/70 rounded-xl px-4 py-3 border border-slate-100">
              {section.emptyText}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {section.items.map((item) => (
                <HabitCard
                  key={item._id}
                  item={item}
                  sectionKey={section.key}
                  onSelect={onSelectHabit}
                  onEdit={onEditHabit}
                  onArchive={onArchiveHabit}
                  onDelete={onDeleteHabit}
                  onToggleComplete={onToggleComplete}
                  onSkip={onSkipHabit}
                  onOpenNote={onOpenNote}
                />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
