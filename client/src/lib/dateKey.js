const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function getTodayDateKey(timeZone = "UTC", now = new Date()) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  }
}

export function parseDateKeyParts(dateKey) {
  if (typeof dateKey !== "string" || !DATE_KEY_RE.test(dateKey)) {
    return null;
  }
  const [year, month, day] = dateKey.split("-").map(Number);
  return { year, month, day };
}

export function formatUtcDateToKey(utcDate) {
  const year = utcDate.getUTCFullYear();
  const month = String(utcDate.getUTCMonth() + 1).padStart(2, "0");
  const day = String(utcDate.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getIsoWeekdayFromDateKey(dateKey) {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) return 1;
  const utcDay = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0)
  ).getUTCDay();
  return utcDay === 0 ? 7 : utcDay;
}

export function addDaysToDateKey(dateKey, delta) {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) return dateKey;
  const shifted = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day + delta, 12, 0, 0)
  );
  return formatUtcDateToKey(shifted);
}

export function isWithinBackdateWindow(dateKey, todayDateKey, maxDays = 7) {
  if (!parseDateKeyParts(dateKey) || !parseDateKeyParts(todayDateKey)) {
    return false;
  }
  const minKey = addDaysToDateKey(todayDateKey, -maxDays);
  return dateKey >= minKey && dateKey <= todayDateKey;
}

export function formatDateKeyLabel(dateKey) {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) return dateKey;
  const dt = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(dt);
}

export function getHeatmapRange(todayDateKey, weeks = 12) {
  const todayWeekday = getIsoWeekdayFromDateKey(todayDateKey);
  const currentMonday = addDaysToDateKey(todayDateKey, -(todayWeekday - 1));
  const from = addDaysToDateKey(currentMonday, -(weeks - 1) * 7);
  const to = addDaysToDateKey(currentMonday, 6);
  return { from, to, totalDays: weeks * 7 };
}

export function getMonthRange(year, month) {
  const firstDay = new Date(Date.UTC(year, month - 1, 1, 12, 0, 0));
  const lastDay = new Date(Date.UTC(year, month, 0, 12, 0, 0));
  return {
    from: formatUtcDateToKey(firstDay),
    to: formatUtcDateToKey(lastDay),
  };
}

export function getMonthGrid(year, month) {
  const firstDay = new Date(Date.UTC(year, month - 1, 1, 12, 0, 0));
  const lastDay = new Date(Date.UTC(year, month, 0, 12, 0, 0));
  const daysInMonth = lastDay.getUTCDate();

  const monthLabel = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(firstDay);

  const firstIsoWeekday = firstDay.getUTCDay() === 0 ? 7 : firstDay.getUTCDay();
  const leadingEmpty = firstIsoWeekday - 1;
  const cells = [];

  for (let i = 0; i < leadingEmpty; i += 1) {
    cells.push(null);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dt = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    cells.push({
      dateKey: formatUtcDateToKey(dt),
      dayNumber: day,
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  return { monthLabel, cells };
}
