import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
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
    ? isWithinBackdateWindow(selectedDateKey, todayDateKey, 0)
    : false;

  return (
    <section
      aria-label="Month calendar"
      className="bg-surface-elevated border border-line rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-medium text-ink">Check-in history</h3>
          <p className="text-xs text-ink-subtle">
            Only today can be edited. Past and future days are read-only.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Previous month"
            className="hf-control min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-line bg-surface hover:bg-surface-muted text-ink-muted cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
          <span className="text-xs font-medium text-ink min-w-[108px] text-center tabular-nums">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Next month"
            className="hf-control min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-line bg-surface hover:bg-surface-muted text-ink-muted cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Weekday Headers */}
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAY_HEADERS.map((day) => (
          <span key={day} className="text-xs font-medium text-ink-subtle">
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
          const editable = isWithinBackdateWindow(dateKey, todayDateKey, 0);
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
            editable ? "" : ", read-only history"
          }`;

          let toneClass =
            "bg-surface border-line text-ink-muted hover:border-accent-line";
          if (!editable) {
            toneClass =
              "bg-surface-muted/50 border-line/60 text-ink-subtle cursor-not-allowed";
          } else if (status === "done") {
            toneClass =
              "bg-accent border-accent text-accent-ink hover:bg-accent-hover";
          } else if (status === "skipped") {
            toneClass =
              "bg-surface-muted border-line-strong text-ink-muted hover:opacity-90";
          }

          return (
            <button
              key={dateKey}
              type="button"
              disabled={!editable}
              aria-label={ariaLabel}
              aria-pressed={isSelected}
              onClick={() => setSelectedDateKey(dateKey)}
              className={`relative min-w-[28px] min-h-[36px] rounded-lg border text-xs font-medium tabular-nums flex flex-col items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-focus-ring ${toneClass} ${
                isSelected ? "ring-1 ring-ink ring-offset-1 ring-offset-surface-elevated" : ""
              } ${isToday && !isSelected ? "border-ink" : ""} ${
                editable ? "cursor-pointer" : ""
              }`}
            >
              <span>{dayNumber}</span>
              {status === "done" && (
                <span aria-hidden="true" className="text-[11px] leading-none">
                  ✓
                </span>
              )}
              {status === "skipped" && (
                <span aria-hidden="true" className="text-[11px] leading-none">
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
      <div className="bg-surface border border-line rounded-lg p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-medium text-ink tabular-nums">
              {selectedDateKey
                ? formatDateKeyLabel(selectedDateKey)
                : "Select a day"}
            </span>
            {selectedCompletion?.status && (
              <span className="ml-2 inline-block px-2 py-0.5 rounded-md text-xs font-medium bg-surface-muted text-ink-muted capitalize">
                {selectedCompletion.status}
              </span>
            )}
          </div>
          {!selectedEditable && (
            <span className="text-xs text-ink-subtle">
              Read-only history (today only)
            </span>
          )}
        </div>

        {selectedCompletion?.note && (
          <p className="text-xs text-ink-muted bg-surface-elevated rounded-lg px-3 py-2 border border-line">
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
              className="hf-control min-h-[40px] px-3.5 py-2 rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-60 text-accent-ink font-medium text-xs cursor-pointer"
            >
              Mark done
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
                className="hf-control min-h-[40px] px-3.5 py-2 rounded-lg border border-line bg-surface-elevated hover:bg-surface-muted disabled:opacity-60 text-ink font-medium text-xs cursor-pointer"
              >
                Skip
              </button>
            )}

            {selectedCompletion && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => onClear(selectedDateKey)}
                className="hf-control min-h-[40px] px-3.5 py-2 rounded-lg border border-danger-line bg-danger-soft hover:opacity-90 disabled:opacity-60 text-danger font-medium text-xs cursor-pointer"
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
              className="hf-control min-h-[40px] px-3.5 py-2 rounded-lg border border-line bg-surface-elevated hover:bg-surface-muted disabled:opacity-60 text-ink font-medium text-xs cursor-pointer"
            >
              {selectedCompletion?.note ? "Edit note" : "Add note"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
