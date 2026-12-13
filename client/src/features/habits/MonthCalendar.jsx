import { useState } from "react";
import {
  formatDateKeyLabel,
  getMonthGrid,
  isWithinBackdateWindow,
  parseDateKeyParts,
} from "../../lib/dateKey";
import { canSkipHabit } from "./scheduleUtils";

const WEEKDAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function MonthCalendar({
  habit,
  todayDateKey,
  completionsByDate,
  onSetStatus,
  onClear,
  onOpenNote,
  isPending = false,
  onMonthChange,
}) {
  const todayParts = parseDateKeyParts(todayDateKey) || {
    year: new Date().getUTCFullYear(),
    month: new Date().getUTCMonth() + 1,
  };

  const [viewYear, setViewYear] = useState(todayParts.year);
  const [viewMonth, setViewMonth] = useState(todayParts.month);
  const [selectedDateKey, setSelectedDateKey] = useState(todayDateKey);

  const { monthLabel, cells } = getMonthGrid(viewYear, viewMonth);
  const skipAllowed = canSkipHabit(habit);

  function goToMonth(nextYear, nextMonth) {
    setViewYear(nextYear);
    setViewMonth(nextMonth);
    if (onMonthChange) {
      onMonthChange(nextYear, nextMonth);
    }
  }

  function handlePrevMonth() {
    if (viewMonth === 1) {
      goToMonth(viewYear - 1, 12);
    } else {
      goToMonth(viewYear, viewMonth - 1);
    }
  }

  function handleNextMonth() {
    if (viewMonth === 12) {
      goToMonth(viewYear + 1, 1);
    } else {
      goToMonth(viewYear, viewMonth + 1);
    }
  }

  const selectedCompletion = selectedDateKey
    ? completionsByDate.get(selectedDateKey)
    : null;
  const selectedEditable = selectedDateKey
    ? isWithinBackdateWindow(selectedDateKey, todayDateKey, 7)
    : false;

  return (
    <section
      aria-label="Month calendar"
      className="bg-surface-muted/60 border border-line rounded-2xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-ink">Edit Recent Days</h3>
          <p className="text-[11px] text-ink-subtle">
            Today and the previous 7 days can be edited.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Previous month"
            className="min-w-[44px] min-h-[44px] p-2 flex items-center justify-center rounded-xl border border-line bg-surface hover:bg-surface-muted text-ink-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink cursor-pointer"
          >
            <svg
              className="w-4 h-4"
              aria-hidden="true"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>
          <span className="text-xs font-bold text-ink min-w-[110px] text-center">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Next month"
            className="min-w-[44px] min-h-[44px] p-2 flex items-center justify-center rounded-xl border border-line bg-surface hover:bg-surface-muted text-ink-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink cursor-pointer"
          >
            <svg
              className="w-4 h-4"
              aria-hidden="true"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 5l7 7-7 7"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Weekday Headers */}
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAY_HEADERS.map((day) => (
          <span key={day} className="text-[10px] font-bold text-ink-subtle">
            {day}
          </span>
        ))}
      </div>

      {/* Day Grid */}
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} className="min-h-[36px]" />;
          }

          const { dateKey, dayNumber } = cell;
          const completion = completionsByDate.get(dateKey);
          const status = completion?.status;
          const hasNote = Boolean(completion?.note);
          const editable = isWithinBackdateWindow(dateKey, todayDateKey, 7);
          const isSelected = dateKey === selectedDateKey;
          const isToday = dateKey === todayDateKey;

          const statusText =
            status === "done"
              ? "Completed"
              : status === "skipped"
              ? "Skipped"
              : "Not completed";
          const ariaLabel = `${formatDateKeyLabel(
            dateKey
          )} (${dateKey}): ${statusText}${
            editable ? "" : ", outside 7-day edit window"
          }`;

          let toneClass =
            "bg-surface border-line text-ink-muted hover:border-accent";
          if (!editable) {
            toneClass =
              "bg-surface-muted/50 border-line/60 text-ink-subtle/50 cursor-not-allowed";
          } else if (status === "done") {
            toneClass =
              "bg-accent border-accent-hover text-accent-ink hover:bg-accent-hover";
          } else if (status === "skipped") {
            toneClass =
              "bg-warning-soft border-warning-line text-warning hover:opacity-90";
          }

          return (
            <button
              key={dateKey}
              type="button"
              disabled={!editable}
              aria-label={ariaLabel}
              aria-pressed={isSelected}
              onClick={() => setSelectedDateKey(dateKey)}
              className={`relative min-w-[28px] min-h-[36px] rounded-xl border text-xs font-bold flex flex-col items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-ink ${toneClass} ${
                isSelected ? "ring-2 ring-ink ring-offset-1" : ""
              } ${isToday && !isSelected ? "border-ink" : ""} ${
                editable ? "cursor-pointer" : ""
              }`}
            >
              <span>{dayNumber}</span>
              {status === "done" && (
                <span aria-hidden="true" className="text-[9px] leading-none">
                  ✓
                </span>
              )}
              {status === "skipped" && (
                <span aria-hidden="true" className="text-[9px] leading-none">
                  »
                </span>
              )}
              {hasNote && (
                <span
                  aria-hidden="true"
                  className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-ink"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Day Action Bar */}
      <div className="bg-surface border border-line rounded-xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-bold text-ink">
              {selectedDateKey
                ? formatDateKeyLabel(selectedDateKey)
                : "Select a day"}
            </span>
            {selectedCompletion?.status && (
              <span className="ml-2 inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-surface-muted text-ink-muted capitalize">
                {selectedCompletion.status}
              </span>
            )}
          </div>
          {!selectedEditable && (
            <span className="text-[11px] text-ink-subtle">
              Outside 7-day edit window
            </span>
          )}
        </div>

        {selectedCompletion?.note && (
          <p className="text-xs text-ink-muted bg-surface-muted/60 rounded-lg px-3 py-2 border border-line">
            {selectedCompletion.note}
          </p>
        )}

        {selectedEditable && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                onSetStatus({
                  dateKey: selectedDateKey,
                  status: "done",
                  note: selectedCompletion?.note || "",
                })
              }
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-60 text-accent-ink font-bold text-xs transition-colors cursor-pointer"
            >
              Mark Done
            </button>

            {skipAllowed && (
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  onSetStatus({
                    dateKey: selectedDateKey,
                    status: "skipped",
                    note: selectedCompletion?.note || "",
                  })
                }
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-warning-line bg-warning-soft hover:opacity-90 disabled:opacity-60 text-warning font-bold text-xs transition-colors cursor-pointer"
              >
                Skip
              </button>
            )}

            {selectedCompletion && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => onClear(selectedDateKey)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-danger-line bg-danger-soft hover:opacity-90 disabled:opacity-60 text-danger font-bold text-xs transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}

            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                onOpenNote({
                  dateKey: selectedDateKey,
                  status: selectedCompletion?.status || "done",
                  note: selectedCompletion?.note || "",
                })
              }
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-line bg-surface-muted hover:bg-surface-muted/80 disabled:opacity-60 text-ink font-bold text-xs transition-colors cursor-pointer"
            >
              {selectedCompletion?.note ? "Edit Note" : "Add Note"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
