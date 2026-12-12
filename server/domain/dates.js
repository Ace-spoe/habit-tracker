const {
  addDays,
  format,
  getISODay,
  getISOWeek,
  getISOWeekYear
} = require('date-fns')
const { TZDate } = require('@date-fns/tz')

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/**
 * Parse and validate a YYYY-MM-DD dateKey into a UTC-noon TZDate
 * so calendar arithmetic is immune to host timezones and DST shifts.
 */
function parseDateKey(dateKey) {
  if (typeof dateKey !== 'string') {
    throw new Error(`Invalid dateKey: ${String(dateKey)}`)
  }
  const match = DATE_KEY_RE.exec(dateKey)
  if (!match) {
    throw new Error(`Invalid dateKey format: ${dateKey}`)
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  const utcNoon = new TZDate(year, month - 1, day, 12, 0, 0, 'UTC')
  if (
    utcNoon.getUTCFullYear() !== year ||
    utcNoon.getUTCMonth() !== month - 1 ||
    utcNoon.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar dateKey: ${dateKey}`)
  }

  return utcNoon
}

function isValidDateKey(dateKey) {
  try {
    parseDateKey(dateKey)
    return true
  } catch {
    return false
  }
}

/**
 * Convert an instant `now` (Date, ISO string, or epoch ms) into a YYYY-MM-DD
 * dateKey in the user's IANA `timeZone`.
 */
function toDateKey(now, timeZone) {
  if (now === null || now === undefined || now === '') {
    throw new Error('now is required')
  }
  if (typeof timeZone !== 'string' || timeZone.trim() === '') {
    throw new Error('timeZone is required')
  }

  const zoned = new TZDate(now, timeZone)
  if (Number.isNaN(zoned.getTime())) {
    throw new Error(`Invalid now value: ${String(now)}`)
  }

  return format(zoned, 'yyyy-MM-dd')
}

/**
 * Step a YYYY-MM-DD dateKey by `delta` calendar days.
 */
function addDaysToDateKey(dateKey, delta) {
  const base = parseDateKey(dateKey)
  return format(addDays(base, delta), 'yyyy-MM-dd')
}

/**
 * Return ISO 8601 weekday for a dateKey (1 = Monday .. 7 = Sunday).
 */
function getIsoWeekday(dateKey) {
  return getISODay(parseDateKey(dateKey))
}

/**
 * Return ISO 8601 week key `YYYY-Www` for a dateKey.
 */
function getIsoWeekKey(dateKey) {
  const d = parseDateKey(dateKey)
  const weekYear = getISOWeekYear(d)
  const week = String(getISOWeek(d)).padStart(2, '0')
  return `${weekYear}-W${week}`
}

/**
 * Return calendar month key `YYYY-MM` for a dateKey.
 */
function getMonthKey(dateKey) {
  parseDateKey(dateKey)
  return dateKey.slice(0, 7)
}

/**
 * Validate whether `dateKey` falls within [today - maxDays, today]
 * in the user's `timeZone`.
 */
function isWithinBackdateWindow(dateKey, now, timeZone, maxDays = 7) {
  if (!isValidDateKey(dateKey)) {
    return false
  }
  const todayKey = toDateKey(now, timeZone)
  const minKey = addDaysToDateKey(todayKey, -maxDays)
  return dateKey >= minKey && dateKey <= todayKey
}

module.exports = {
  isValidDateKey,
  toDateKey,
  addDaysToDateKey,
  getIsoWeekday,
  getIsoWeekKey,
  getMonthKey,
  isWithinBackdateWindow
}
