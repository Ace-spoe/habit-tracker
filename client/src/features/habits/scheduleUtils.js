import { getIsoWeekdayFromDateKey } from "../../lib/dateKey";

export const WEEKDAYS = [
  { value: 1, short: "Mon", label: "Monday" },
  { value: 2, short: "Tue", label: "Tuesday" },
  { value: 3, short: "Wed", label: "Wednesday" },
  { value: 4, short: "Thu", label: "Thursday" },
  { value: 5, short: "Fri", label: "Friday" },
  { value: 6, short: "Sat", label: "Saturday" },
  { value: 7, short: "Sun", label: "Sunday" },
];

export function getEffectiveSchedule(habit) {
  if (habit?.schedule?.type) {
    return habit.schedule;
  }
  if (habit?.frequency === "weekly") {
    return { type: "timesPerWeek", target: 1 };
  }
  if (habit?.frequency === "monthly") {
    return { type: "timesPerMonth", target: 1 };
  }
  return { type: "daily" };
}

export function canSkipHabit(habit) {
  const schedule = getEffectiveSchedule(habit);
  return schedule.type === "daily" || schedule.type === "weekdays";
}

export function formatScheduleLabel(schedule) {
  if (!schedule?.type) return "Daily";
  switch (schedule.type) {
    case "daily":
      return "Daily";
    case "weekdays": {
      const days = [...(schedule.days || [])].sort((a, b) => a - b);
      if (days.length === 7) return "Every day";
      if (days.length === 0) return "Weekdays";
      return days
        .map((d) => WEEKDAYS.find((w) => w.value === d)?.short || String(d))
        .join(", ");
    }
    case "timesPerWeek":
      return `${schedule.target}x / week`;
    case "timesPerMonth":
      return `${schedule.target}x / month`;
    default:
      return "Daily";
  }
}

export function formatStreakText(habit) {
  const schedule = getEffectiveSchedule(habit);
  const count = habit?.currentStreak ?? habit?.streak ?? 0;

  if (schedule.type === "timesPerWeek") {
    return `Streak: ${count} ${count === 1 ? "week" : "weeks"}`;
  }
  if (schedule.type === "timesPerMonth") {
    return `Streak: ${count} ${count === 1 ? "month" : "months"}`;
  }
  return `Streak: ${count} ${count === 1 ? "day" : "days"}`;
}

export function getPeriodProgressInfo(habit) {
  const schedule = getEffectiveSchedule(habit);
  if (schedule.type !== "timesPerWeek" && schedule.type !== "timesPerMonth") {
    return null;
  }
  const completed = habit?.periodProgress?.completed ?? 0;
  const target = habit?.periodProgress?.target ?? schedule.target ?? 1;
  const unit = schedule.type === "timesPerWeek" ? "this week" : "this month";

  if (completed > target) {
    const extra = completed - target;
    const label = `${target} / ${target} (+${extra}) ${unit}`;
    return {
      status: "exceeded",
      completed,
      target,
      extra,
      unit,
      symbol: "✓",
      label,
      text: `✓ ${label}`,
      srSuffix: ` (target met, ${extra} extra)`,
    };
  }

  if (completed === target) {
    const label = `${target} / ${target} ${unit}`;
    return {
      status: "met",
      completed,
      target,
      extra: 0,
      unit,
      symbol: "✓",
      label,
      text: `✓ ${label}`,
      srSuffix: " (target met)",
    };
  }

  const label = `${completed} / ${target} ${unit}`;
  return {
    status: "under",
    completed,
    target,
    extra: 0,
    unit,
    symbol: null,
    label,
    text: label,
    srSuffix: "",
  };
}

export function formatPeriodProgressText(habit) {
  return getPeriodProgressInfo(habit)?.text ?? null;
}

export function isHabitDueToday(habit, dateKey) {
  if (typeof habit?.dueToday === "boolean") {
    return habit.dueToday;
  }
  const schedule = getEffectiveSchedule(habit);
  if (schedule.type === "weekdays") {
    const todayWeekday = getIsoWeekdayFromDateKey(dateKey);
    return Array.isArray(schedule.days) && schedule.days.includes(todayWeekday);
  }
  if (schedule.type === "timesPerWeek" || schedule.type === "timesPerMonth") {
    const completed = habit?.periodProgress?.completed ?? 0;
    const target = habit?.periodProgress?.target ?? schedule.target ?? 1;
    return completed < target;
  }
  return true;
}

export function groupHabitsForToday(habits, dateKey) {
  const dueToday = [];
  const done = [];
  const notToday = [];

  for (const habit of habits || []) {
    if (habit.doneToday || habit.skippedToday) {
      done.push(habit);
    } else if (isHabitDueToday(habit, dateKey)) {
      dueToday.push(habit);
    } else {
      notToday.push(habit);
    }
  }

  return { dueToday, done, notToday };
}
