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
      className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Edit Recent Days</h3>
          <p className="text-[11px] text-slate-500">
            Today and the previous 7 days can be edited.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Previous month"
            className="min-w-[36px] min-h-[36px] p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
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
          <span className="text-xs font-bold text-slate-800 min-w-[110px] text-center">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Next month"
            className="min-w-[36px] min-h-[36px] p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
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
          <span key={day} className="text-[10px] font-bold text-slate-500">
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
            "bg-white border-slate-200 text-slate-700 hover:border-teal-400";
          if (!editable) {
            toneClass =
              "bg-slate-100/70 border-slate-200/60 text-slate-400 cursor-not-allowed";
          } else if (status === "done") {
            toneClass =
              "bg-teal-500 border-teal-600 text-white hover:bg-teal-600";
          } else if (status === "skipped") {
            toneClass =
              "bg-amber-100 border-amber-400 text-amber-900 hover:bg-amber-200";
          }

          return (
            <button
              key={dateKey}
              type="button"
              disabled={!editable}
              aria-label={ariaLabel}
              aria-pressed={isSelected}
              onClick={() => setSelectedDateKey(dateKey)}
              className={`relative min-w-[28px] min-h-[36px] rounded-xl border text-xs font-bold flex flex-col items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-slate-900 ${toneClass} ${
                isSelected ? "ring-2 ring-slate-900 ring-offset-1" : ""
              } ${isToday && !isSelected ? "border-slate-900" : ""} ${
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
                  className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-slate-900"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Day Action Bar */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-bold text-slate-900">
              {selectedDateKey
                ? formatDateKeyLabel(selectedDateKey)
                : "Select a day"}
            </span>
            {selectedCompletion?.status && (
              <span className="ml-2 inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 capitalize">
                {selectedCompletion.status}
              </span>
            )}
          </div>
          {!selectedEditable && (
            <span className="text-[11px] text-slate-500">
              Outside 7-day edit window
            </span>
          )}
        </div>

        {selectedCompletion?.note && (
          <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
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
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-teal-400 hover:bg-teal-500 disabled:opacity-60 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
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
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-60 text-amber-900 font-bold text-xs transition-colors cursor-pointer"
              >
                Skip
              </button>
            )}

            {selectedCompletion && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => onClear(selectedDateKey)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 disabled:opacity-60 text-rose-700 font-bold text-xs transition-colors cursor-pointer"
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
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-60 text-slate-800 font-bold text-xs transition-colors cursor-pointer"
            >
              {selectedCompletion?.note ? "Edit Note" : "Add Note"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
