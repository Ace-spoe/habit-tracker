import { useId, useRef, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "../../components/ui/Dialog";
import { WEEKDAYS, getEffectiveSchedule } from "./scheduleUtils";
import CategoryIcon from "./CategoryIcon";
import { HABIT_CATEGORIES, HABIT_COLORS, HABIT_ICONS } from "./categoryConstants";

const SCHEDULE_OPTIONS = [
  { type: "daily", label: "Daily", description: "Every day" },
  { type: "weekdays", label: "Specific weekdays", description: "Choose days of the week" },
  { type: "timesPerWeek", label: "Times per week", description: "Flexible weekly target" },
  { type: "timesPerMonth", label: "Times per month", description: "Flexible monthly target" },
];

const DEFAULT_REMINDER_WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

function getInitialFormState(habit) {
  if (!habit) {
    return {
      name: "",
      minVersion: "",
      category: "",
      color: "",
      icon: "",
      scheduleType: "daily",
      days: [],
      weekTarget: "3",
      monthTarget: "10",
      reminderEnabled: false,
      reminderTime: "09:00",
      reminderWeekdays: [...DEFAULT_REMINDER_WEEKDAYS],
    };
  }
  const schedule = getEffectiveSchedule(habit);
  return {
    name: habit.name || "",
    minVersion: habit.minVersion || "",
    category: habit.category || "",
    color: habit.color || "",
    icon: habit.icon || "",
    scheduleType: schedule.type || "daily",
    days: schedule.type === "weekdays" && Array.isArray(schedule.days) ? [...schedule.days] : [],
    weekTarget: schedule.type === "timesPerWeek" ? String(schedule.target ?? 3) : "3",
    monthTarget: schedule.type === "timesPerMonth" ? String(schedule.target ?? 10) : "10",
    reminderEnabled: Boolean(habit.reminder?.enabled),
    reminderTime: habit.reminder?.time || "09:00",
    reminderWeekdays:
      Array.isArray(habit.reminder?.weekdays) && habit.reminder.weekdays.length > 0
        ? [...habit.reminder.weekdays]
        : [...DEFAULT_REMINDER_WEEKDAYS],
  };
}

function HabitFormBody({ habit, onSubmit, onCancel, isSubmitting, serverError }) {
  const initial = getInitialFormState(habit);
  const [name, setName] = useState(initial.name);
  const [minVersion, setMinVersion] = useState(initial.minVersion);
  const [category, setCategory] = useState(initial.category);
  const [color, setColor] = useState(initial.color);
  const [icon, setIcon] = useState(initial.icon);
  const [scheduleType, setScheduleType] = useState(initial.scheduleType);
  const [days, setDays] = useState(initial.days);
  const [weekTarget, setWeekTarget] = useState(initial.weekTarget);
  const [monthTarget, setMonthTarget] = useState(initial.monthTarget);
  const [reminderEnabled, setReminderEnabled] = useState(initial.reminderEnabled);
  const [reminderTime, setReminderTime] = useState(initial.reminderTime);
  const [reminderWeekdays, setReminderWeekdays] = useState(initial.reminderWeekdays);
  const [errors, setErrors] = useState({});

  const nameId = useId();
  const nameErrorId = useId();
  const minVersionId = useId();
  const minVersionErrorId = useId();
  const daysErrorId = useId();
  const weekTargetId = useId();
  const weekTargetErrorId = useId();
  const monthTargetId = useId();
  const monthTargetErrorId = useId();
  const reminderToggleId = useId();
  const reminderTimeId = useId();
  const reminderTimeErrorId = useId();
  const reminderDaysErrorId = useId();

  const isEdit = Boolean(habit);

  function toggleDay(dayValue) {
    setDays((prev) =>
      prev.includes(dayValue)
        ? prev.filter((d) => d !== dayValue)
        : [...prev, dayValue].sort((a, b) => a - b)
    );
    setErrors((prev) => ({ ...prev, days: undefined }));
  }

  function toggleReminderDay(dayValue) {
    setReminderWeekdays((prev) =>
      prev.includes(dayValue)
        ? prev.filter((d) => d !== dayValue)
        : [...prev, dayValue].sort((a, b) => a - b)
    );
    setErrors((prev) => ({ ...prev, reminderWeekdays: undefined }));
  }

  function validate() {
    const nextErrors = {};
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      nextErrors.name = "Habit name must be at least 2 characters";
    } else if (trimmedName.length > 100) {
      nextErrors.name = "Habit name must be 100 characters or less";
    }

    if (minVersion.trim().length > 120) {
      nextErrors.minVersion = "Minimum version must be 120 characters or less";
    }

    if (scheduleType === "weekdays" && days.length === 0) {
      nextErrors.days = "Select at least one weekday";
    }

    if (scheduleType === "timesPerWeek") {
      const parsed = Number(weekTarget);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 7) {
        nextErrors.weekTarget = "Enter a whole number between 1 and 7";
      }
    }

    if (scheduleType === "timesPerMonth") {
      const parsed = Number(monthTarget);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 31) {
        nextErrors.monthTarget = "Enter a whole number between 1 and 31";
      }
    }

    if (reminderEnabled) {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(reminderTime)) {
        nextErrors.reminderTime = "Enter a valid reminder time (HH:mm)";
      }
      if (reminderWeekdays.length === 0) {
        nextErrors.reminderWeekdays = "Select at least one reminder day";
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function buildSchedule() {
    switch (scheduleType) {
      case "weekdays":
        return { type: "weekdays", days: [...days].sort((a, b) => a - b) };
      case "timesPerWeek":
        return { type: "timesPerWeek", target: Number(weekTarget) };
      case "timesPerMonth":
        return { type: "timesPerMonth", target: Number(monthTarget) };
      default:
        return { type: "daily" };
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    const trimmedMin = minVersion.trim();
    const hadMinVersion = Boolean(habit?.minVersion);
    const hadCategory = Boolean(habit?.category);
    const hadColor = Boolean(habit?.color);
    const hadIcon = Boolean(habit?.icon);
    const hadReminder = Boolean(habit?.reminder?.enabled);
    const reminderPayload = reminderEnabled
      ? {
          enabled: true,
          time: reminderTime,
          weekdays: [...reminderWeekdays].sort((a, b) => a - b),
        }
      : isEdit && hadReminder
      ? { enabled: false }
      : undefined;

    await onSubmit({
      name: name.trim(),
      schedule: buildSchedule(),
      minVersion: trimmedMin || (isEdit && hadMinVersion ? null : undefined),
      category: category || (isEdit && hadCategory ? null : undefined),
      color: color || (isEdit && hadColor ? null : undefined),
      icon: icon || (isEdit && hadIcon ? null : undefined),
      ...(reminderPayload !== undefined ? { reminder: reminderPayload } : {}),
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {serverError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-danger-soft border border-danger-line text-danger text-xs font-medium"
        >
          {serverError}
        </div>
      )}

      <div>
        <label htmlFor={nameId} className="block text-xs font-semibold text-ink-muted mb-1.5">
          Habit Name
        </label>
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-accent-soft text-accent-soft-ink border border-accent-line"
            style={color ? { backgroundColor: `${color}22`, color } : undefined}
          >
            <CategoryIcon
              icon={icon || undefined}
              category={category || "Other"}
              className="w-5 h-5"
            />
          </div>
          <input
            id={nameId}
            type="text"
            placeholder="e.g. Read 20 pages"
            value={name}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? nameErrorId : undefined}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
            }}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl border border-border-subtle text-sm text-ink placeholder:text-ink-subtle hf-nested-card focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-transparent transition-colors"
          />
        </div>
        {errors.name && (
          <p id={nameErrorId} role="alert" className="mt-1.5 text-xs font-medium text-danger">
            {errors.name}
          </p>
        )}
      </div>

      <div>
        <label htmlFor={minVersionId} className="block text-xs font-semibold text-ink-muted mb-1.5">
          Minimum version (optional)
        </label>
        <input
          id={minVersionId}
          type="text"
          maxLength={120}
          placeholder="e.g. Read 1 page or 2-minute version"
          value={minVersion}
          aria-invalid={Boolean(errors.minVersion)}
          aria-describedby={errors.minVersion ? minVersionErrorId : undefined}
          onChange={(e) => {
            setMinVersion(e.target.value);
            if (errors.minVersion) setErrors((prev) => ({ ...prev, minVersion: undefined }));
          }}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-line text-sm text-ink placeholder:text-ink-subtle bg-surface-muted/60 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-transparent transition-colors"
        />
        {errors.minVersion && (
          <p id={minVersionErrorId} role="alert" className="mt-1.5 text-xs font-medium text-danger">
            {errors.minVersion}
          </p>
        )}
      </div>

      <fieldset className="space-y-2.5">
        <legend className="text-xs font-semibold text-ink-muted">Schedule</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {SCHEDULE_OPTIONS.map((option) => {
            const checked = scheduleType === option.type;
            return (
              <label
                key={option.type}
                className={`flex items-start gap-2.5 min-h-[44px] p-3 rounded-xl border cursor-pointer transition-colors ${
                  checked
                    ? "bg-accent-soft border-accent-line text-ink"
                    : "bg-surface-muted/60 border-line text-ink-muted hover:bg-surface-muted"
                }`}
              >
                <input
                  type="radio"
                  name="scheduleType"
                  value={option.type}
                  checked={checked}
                  onChange={() => {
                    setScheduleType(option.type);
                    setErrors((prev) => ({
                      ...prev,
                      days: undefined,
                      weekTarget: undefined,
                      monthTarget: undefined,
                    }));
                  }}
                  className="mt-0.5 accent-teal-600"
                />
                <span className="flex flex-col">
                  <span className="text-xs font-bold leading-tight">{option.label}</span>
                  <span className="text-[11px] text-ink-subtle mt-0.5">{option.description}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {scheduleType === "weekdays" && (
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold text-ink-muted">Select weekdays</legend>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((day) => {
              const selected = days.includes(day.value);
              return (
                <label
                  key={day.value}
                  className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-focus-ring focus-within:ring-offset-1 ${
                    selected
                      ? "bg-accent border-accent-hover text-accent-ink"
                      : "bg-surface-muted/60 border-line text-ink-muted hover:bg-surface-muted"
                  }`}
                >
                  <input
                    type="checkbox"
                    aria-label={day.label}
                    checked={selected}
                    onChange={() => toggleDay(day.value)}
                    className="sr-only"
                  />
                  <span>{day.short}</span>
                </label>
              );
            })}
          </div>
          {errors.days && (
            <p id={daysErrorId} role="alert" className="text-xs font-medium text-danger">
              {errors.days}
            </p>
          )}
        </fieldset>
      )}

      {scheduleType === "timesPerWeek" && (
        <div>
          <label
            htmlFor={weekTargetId}
            className="block text-xs font-semibold text-ink-muted mb-1.5"
          >
            Times per week (1–7)
          </label>
          <input
            id={weekTargetId}
            type="number"
            min={1}
            max={7}
            step={1}
            value={weekTarget}
            aria-invalid={Boolean(errors.weekTarget)}
            aria-describedby={errors.weekTarget ? weekTargetErrorId : undefined}
            onChange={(e) => {
              setWeekTarget(e.target.value);
              if (errors.weekTarget) {
                setErrors((prev) => ({ ...prev, weekTarget: undefined }));
              }
            }}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-line text-sm text-ink bg-surface-muted/60 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-transparent"
          />
          {errors.weekTarget && (
            <p
              id={weekTargetErrorId}
              role="alert"
              className="mt-1.5 text-xs font-medium text-danger"
            >
              {errors.weekTarget}
            </p>
          )}
        </div>
      )}

      {scheduleType === "timesPerMonth" && (
        <div>
          <label
            htmlFor={monthTargetId}
            className="block text-xs font-semibold text-ink-muted mb-1.5"
          >
            Times per month (1–31)
          </label>
          <input
            id={monthTargetId}
            type="number"
            min={1}
            max={31}
            step={1}
            value={monthTarget}
            aria-invalid={Boolean(errors.monthTarget)}
            aria-describedby={errors.monthTarget ? monthTargetErrorId : undefined}
            onChange={(e) => {
              setMonthTarget(e.target.value);
              if (errors.monthTarget) {
                setErrors((prev) => ({ ...prev, monthTarget: undefined }));
              }
            }}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-line text-sm text-ink bg-surface-muted/60 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-transparent"
          />
          {errors.monthTarget && (
            <p
              id={monthTargetErrorId}
              role="alert"
              className="mt-1.5 text-xs font-medium text-danger"
            >
              {errors.monthTarget}
            </p>
          )}
        </div>
      )}

      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold text-ink-muted">Category (optional)</legend>
        <div className="flex flex-wrap gap-2">
          <label
            className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-focus-ring focus-within:ring-offset-1 ${
              category === ""
                ? "bg-accent-soft border-accent-line text-accent-text"
                : "bg-surface-muted/60 border-line text-ink-muted hover:bg-surface-muted"
            }`}
          >
            <input
              type="radio"
              name="habitCategory"
              value=""
              checked={category === ""}
              onChange={() => setCategory("")}
              className="sr-only"
            />
            <span>None</span>
          </label>
          {HABIT_CATEGORIES.map((cat) => {
            const selected = category === cat.value;
            return (
              <label
                key={cat.value}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-focus-ring focus-within:ring-offset-1 ${
                  selected
                    ? "bg-accent-soft border-accent-line text-accent-text"
                    : "bg-surface-muted/60 border-line text-ink-muted hover:bg-surface-muted"
                }`}
              >
                <input
                  type="radio"
                  name="habitCategory"
                  value={cat.value}
                  checked={selected}
                  onChange={() => setCategory(cat.value)}
                  className="sr-only"
                />
                <CategoryIcon category={cat.value} className="w-3.5 h-3.5 shrink-0" />
                <span>{cat.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="space-y-2">
        <p className="text-xs font-semibold text-ink-muted">Icon (optional)</p>
        <div role="group" aria-label="Icon (optional)" className="flex flex-wrap gap-1.5">
          <button
            type="button"
            aria-label="Default icon"
            aria-pressed={icon === ""}
            onClick={() => setIcon("")}
            className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 ${
              icon === ""
                ? "bg-accent-soft border-accent-line text-accent-text"
                : "bg-surface-muted/60 border-line text-ink-muted hover:bg-surface-muted"
            }`}
          >
            <span>Auto</span>
          </button>
          {HABIT_ICONS.map((item) => {
            const selected = icon === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={`${item.label} icon`}
                aria-pressed={selected}
                onClick={() => setIcon(item.id)}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 ${
                  selected
                    ? "bg-accent-soft border-accent-line text-accent-text"
                    : "bg-surface-muted/60 border-line text-ink-muted hover:bg-surface-muted"
                }`}
              >
                <CategoryIcon icon={item.id} className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold text-ink-muted">Color (optional)</legend>
        <div className="flex flex-wrap gap-2">
          <label
            className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-focus-ring focus-within:ring-offset-1 ${
              color === ""
                ? "bg-accent-soft border-accent-line text-accent-text"
                : "bg-surface-muted/60 border-line text-ink-muted hover:bg-surface-muted"
            }`}
          >
            <input
              type="radio"
              name="habitColor"
              value=""
              checked={color === ""}
              onChange={() => setColor("")}
              className="sr-only"
            />
            <span>Default</span>
          </label>
          {HABIT_COLORS.map((col) => {
            const selected = color === col.value;
            return (
              <label
                key={col.value}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-focus-ring focus-within:ring-offset-1 ${
                  selected
                    ? "bg-ink border-ink text-surface"
                    : "bg-surface-muted/60 border-line text-ink-muted hover:bg-surface-muted"
                }`}
              >
                <input
                  type="radio"
                  name="habitColor"
                  value={col.value}
                  checked={selected}
                  onChange={() => setColor(col.value)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                  style={{ backgroundColor: col.value }}
                />
                <span>{col.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="p-4 rounded-2xl bg-surface-muted/60 border border-line space-y-3">
        <label
          htmlFor={reminderToggleId}
          className="flex items-center justify-between gap-3 min-h-[44px] cursor-pointer"
        >
          <span>
            <span className="block text-xs font-semibold text-ink">
              Enable reminder
            </span>
            <span className="block text-[11px] text-ink-subtle">
              Receive a gentle nudge at your chosen time
            </span>
          </span>
          <input
            id={reminderToggleId}
            type="checkbox"
            checked={reminderEnabled}
            onChange={(e) => {
              setReminderEnabled(e.target.checked);
              if (!e.target.checked) {
                setErrors((prev) => ({
                  ...prev,
                  reminderTime: undefined,
                  reminderWeekdays: undefined,
                }));
              }
            }}
            className="w-6 h-6 accent-teal-600 cursor-pointer"
          />
        </label>

        {reminderEnabled && (
          <div className="space-y-3 pt-1">
            <div>
              <label
                htmlFor={reminderTimeId}
                className="block text-xs font-semibold text-ink-muted mb-1.5"
              >
                Reminder time
              </label>
              <input
                id={reminderTimeId}
                type="time"
                value={reminderTime}
                aria-invalid={Boolean(errors.reminderTime)}
                aria-describedby={errors.reminderTime ? reminderTimeErrorId : undefined}
                onChange={(e) => {
                  setReminderTime(e.target.value);
                  if (errors.reminderTime) {
                    setErrors((prev) => ({ ...prev, reminderTime: undefined }));
                  }
                }}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-line text-sm text-ink bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
              />
              {errors.reminderTime && (
                <p
                  id={reminderTimeErrorId}
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-danger"
                >
                  {errors.reminderTime}
                </p>
              )}
            </div>

            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-ink-muted">Reminder days</legend>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS.map((day) => {
                  const selected = reminderWeekdays.includes(day.value);
                  return (
                    <label
                      key={day.value}
                      className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors motion-reduce:transition-none focus-within:ring-2 focus-within:ring-focus-ring focus-within:ring-offset-1 ${
                        selected
                          ? "bg-accent border-accent-hover text-accent-ink"
                          : "bg-surface border-line text-ink-muted hover:bg-surface-muted"
                      }`}
                    >
                      <input
                        type="checkbox"
                        aria-label={`Reminder ${day.label}`}
                        checked={selected}
                        onChange={() => toggleReminderDay(day.value)}
                        className="sr-only"
                      />
                      <span>{day.short}</span>
                    </label>
                  );
                })}
              </div>
              {errors.reminderWeekdays && (
                <p
                  id={reminderDaysErrorId}
                  role="alert"
                  className="text-xs font-medium text-danger"
                >
                  {errors.reminderWeekdays}
                </p>
              )}
            </fieldset>
          </div>
        )}
      </div>

      <div className="pt-2 flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="w-1/2 min-h-[44px] py-2.5 px-4 bg-surface-muted hover:bg-surface-muted/80 text-ink font-bold text-xs rounded-xl transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-1/2 min-h-[44px] py-2.5 px-4 bg-accent hover:bg-accent-hover disabled:opacity-60 text-accent-ink font-bold text-xs rounded-xl transition-colors shadow-md shadow-teal-500/20 cursor-pointer"
        >
          {isSubmitting ? "Saving..." : isEdit ? "Save Changes" : "Create Habit"}
        </button>
      </div>
    </form>
  );
}

export default function HabitFormDialog({
  open,
  onOpenChange,
  habit = null,
  onSubmit,
  isSubmitting = false,
  serverError = "",
}) {
  const isEdit = Boolean(habit);
  const previousFocusRef = useRef(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="hf-glass-strong p-6 sm:p-8"
        onOpenAutoFocus={() => {
          if (document.activeElement instanceof HTMLElement) {
            previousFocusRef.current = document.activeElement;
          }
        }}
        onCloseAutoFocus={(e) => {
          if (previousFocusRef.current && previousFocusRef.current.isConnected) {
            e.preventDefault();
            previousFocusRef.current.focus();
            previousFocusRef.current = null;
          }
        }}
      >
        <div className="flex justify-between items-center mb-4">
          <DialogTitle className="text-xl">
            {isEdit ? "Edit Habit" : "Add New Habit"}
          </DialogTitle>
          <DialogClose asChild>
            <button
              type="button"
              aria-label="Close dialog"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-ink-subtle hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer"
            >
              <svg className="w-5 h-5" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </DialogClose>
        </div>

        <DialogDescription className="mb-5">
          {isEdit
            ? "Update the habit name or change its schedule."
            : "Choose a name and schedule for your new habit."}
        </DialogDescription>

        {open && (
          <HabitFormBody
            key={habit?._id || "new"}
            habit={habit}
            onSubmit={onSubmit}
            onCancel={() => onOpenChange(false)}
            isSubmitting={isSubmitting}
            serverError={serverError}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
