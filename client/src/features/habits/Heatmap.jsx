import { useState } from "react";
import {
  addDaysToDateKey,
  formatDateKeyLabel,
  getHeatmapRange,
} from "../../lib/dateKey";

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function buildCellAriaLabel(dateKey, completion, todayDateKey) {
  const dateLabel = formatDateKeyLabel(dateKey);
  if (dateKey > todayDateKey) {
    return `${dateLabel} (${dateKey}): Upcoming`;
  }
  if (!completion) {
    return `${dateLabel} (${dateKey}): Not completed`;
  }
  const statusLabel =
    completion.status === "done"
      ? "Completed"
      : completion.status === "skipped"
      ? "Skipped"
      : "Not completed";
  if (completion.note) {
    return `${dateLabel} (${dateKey}): ${statusLabel} — ${completion.note}`;
  }
  return `${dateLabel} (${dateKey}): ${statusLabel}`;
}

export default function Heatmap({
  todayDateKey,
  completionsByDate,
  onSelectDate,
}) {
  const { from, totalDays } = getHeatmapRange(todayDateKey, 12);
  const [inspectedKey, setInspectedKey] = useState(todayDateKey);

  // Build 12 columns (weeks) x 7 rows (Mon..Sun)
  const weeks = [];
  for (let w = 0; w < 12; w += 1) {
    const col = [];
    for (let d = 0; d < 7; d += 1) {
      const offset = w * 7 + d;
      if (offset < totalDays) {
        col.push(addDaysToDateKey(from, offset));
      }
    }
    weeks.push(col);
  }

  const inspectedCompletion = inspectedKey
    ? completionsByDate.get(inspectedKey)
    : null;

  return (
    <section
      aria-label="12-week heatmap"
      className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900">12-Week Activity</h3>
        <span className="text-[11px] font-medium text-slate-500">
          {formatDateKeyLabel(from)} – {formatDateKeyLabel(todayDateKey)}
        </span>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-2 items-start min-w-full">
          {/* Weekday row labels */}
          <div className="grid grid-rows-7 gap-1.5 pr-1 text-[10px] font-bold text-slate-500 select-none">
            {WEEKDAY_LABELS.map((label) => (
              <span
                key={label}
                className="h-6 sm:h-7 flex items-center justify-end"
              >
                {label}
              </span>
            ))}
          </div>

          {/* 12 Week columns */}
          <div className="grid grid-cols-12 gap-1.5 flex-1">
            {weeks.map((week, weekIdx) => (
              <div key={weekIdx} className="grid grid-rows-7 gap-1.5">
                {week.map((dateKey) => {
                  const completion = completionsByDate.get(dateKey);
                  const isToday = dateKey === todayDateKey;
                  const isFuture = dateKey > todayDateKey;
                  const status = completion?.status;
                  const hasNote = Boolean(completion?.note);
                  const ariaLabel = buildCellAriaLabel(
                    dateKey,
                    completion,
                    todayDateKey
                  );

                  let cellStyle =
                    "bg-white border-slate-200 text-slate-400 hover:border-slate-400";
                  if (isFuture) {
                    cellStyle =
                      "bg-slate-100/60 border-dashed border-slate-200 text-slate-300";
                  } else if (status === "done") {
                    cellStyle =
                      "bg-teal-500 border-teal-600 text-white hover:bg-teal-600";
                  } else if (status === "skipped") {
                    cellStyle =
                      "bg-amber-100 border-amber-400 text-amber-900 hover:bg-amber-200";
                  }

                  return (
                    <button
                      key={dateKey}
                      type="button"
                      aria-label={ariaLabel}
                      title={ariaLabel}
                      onFocus={() => setInspectedKey(dateKey)}
                      onClick={() => {
                        setInspectedKey(dateKey);
                        if (onSelectDate) onSelectDate(dateKey);
                      }}
                      className={`relative min-w-[24px] min-h-[24px] w-6 h-6 sm:w-7 sm:h-7 rounded-md border flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-1 cursor-pointer ${cellStyle} ${
                        isToday ? "ring-2 ring-slate-900 ring-offset-1" : ""
                      }`}
                    >
                      {status === "done" && (
                        <svg
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={3}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                      )}
                      {status === "skipped" && (
                        <span
                          aria-hidden="true"
                          className="text-[11px] font-black leading-none"
                        >
                          »
                        </span>
                      )}
                      {!status && !isFuture && (
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-1.5 rounded-full bg-slate-200"
                        />
                      )}
                      {hasNote && (
                        <span
                          aria-hidden="true"
                          className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-slate-900 border border-white"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Inspected cell summary (helpful for keyboard & screen-reader/visual inspection) */}
      {inspectedKey && (
        <div className="bg-white border border-slate-200/80 rounded-xl px-3.5 py-2.5 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-bold text-slate-900">
              {formatDateKeyLabel(inspectedKey)}
            </span>
            <span className="mx-1.5 text-slate-300">•</span>
            <span>
              {inspectedKey > todayDateKey
                ? "Upcoming"
                : inspectedCompletion?.status === "done"
                ? "Completed"
                : inspectedCompletion?.status === "skipped"
                ? "Skipped"
                : "Not completed"}
            </span>
          </div>
          {inspectedCompletion?.note && (
            <p className="text-slate-600 italic truncate max-w-full">
              &ldquo;{inspectedCompletion.note}&rdquo;
            </p>
          )}
        </div>
      )}

      {/* Non-color-only Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 font-medium pt-2 border-t border-slate-200/70">
        <div className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="w-4 h-4 rounded bg-teal-500 border border-teal-600 text-white inline-flex items-center justify-center text-[10px] font-bold"
          >
            ✓
          </span>
          <span>Completed</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="w-4 h-4 rounded bg-amber-100 border border-amber-400 text-amber-900 inline-flex items-center justify-center text-[10px] font-black"
          >
            »
          </span>
          <span>Skipped</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="w-4 h-4 rounded bg-white border border-slate-300 inline-flex items-center justify-center"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
          </span>
          <span>Not completed</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-full bg-slate-900 inline-block"
          />
          <span>Has note</span>
        </div>
      </div>
    </section>
  );
}
