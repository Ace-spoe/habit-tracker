const { format, getISODay } = require('date-fns')
const { TZDate } = require('@date-fns/tz')
const { toDateKey } = require('./dates')

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/

/**
 * Parse an `HH:mm` string into minutes since midnight (0..1439), or null if invalid.
 */
function parseTimeToMinutes(hhmm) {
  if (typeof hhmm !== 'string') return null
  const match = TIME_RE.exec(hhmm.trim())
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

/**
 * Resolve local dateKey, ISO weekday (1..7), HH:mm string, and minutesOfDay
 * for instant `now` in IANA `timeZone`.
 */
function getLocalTimeInfo(now, timeZone) {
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

  const time = format(zoned, 'HH:mm')
  const minutesOfDay = parseTimeToMinutes(time)
  return {
    dateKey: format(zoned, 'yyyy-MM-dd'),
    isoWeekday: getISODay(zoned),
    time,
    minutesOfDay
  }
}

/**
 * Return true if `minutesOfDay` falls within `quietHours` (supports overnight wrap like 22:00-07:00).
 */
function isWithinQuietHours(minutesOfDay, quietHours) {
  if (!quietHours || !quietHours.enabled) {
    return false
  }
  const startMin = parseTimeToMinutes(quietHours.start)
  const endMin = parseTimeToMinutes(quietHours.end)
  if (startMin === null || endMin === null || startMin === endMin) {
    return false
  }

  if (startMin < endMin) {
    return minutesOfDay >= startMin && minutesOfDay < endMin
  }
  return minutesOfDay >= startMin || minutesOfDay < endMin
}

/**
 * Determine whether a habit reminder is due at `now` in `timeZone`.
 * Pure function: takes `now` and `timeZone` explicitly; never calls `new Date()`.
 */
function evaluateReminder({
  reminder,
  reminderSettings,
  now,
  timeZone,
  windowMinutes = 5
}) {
  if (!reminder || reminder.enabled !== true) {
    return { due: false, reason: 'disabled' }
  }

  const targetMin = parseTimeToMinutes(reminder.time)
  if (targetMin === null) {
    return { due: false, reason: 'invalid_time' }
  }

  const local = getLocalTimeInfo(now, timeZone)

  if (reminderSettings && reminderSettings.pausedAll === true) {
    return { due: false, dateKey: local.dateKey, reason: 'paused_all' }
  }

  if (isWithinQuietHours(local.minutesOfDay, reminderSettings && reminderSettings.quietHours)) {
    return { due: false, dateKey: local.dateKey, reason: 'quiet_hours' }
  }

  if (Array.isArray(reminder.weekdays) && reminder.weekdays.length > 0) {
    if (!reminder.weekdays.includes(local.isoWeekday)) {
      return { due: false, dateKey: local.dateKey, reason: 'wrong_weekday' }
    }
  }

  if (reminder.lastSentDateKey === local.dateKey) {
    return { due: false, dateKey: local.dateKey, reason: 'already_sent' }
  }

  if (reminder.lastSentAt) {
    const sentDateKey = toDateKey(reminder.lastSentAt, timeZone)
    if (sentDateKey === local.dateKey) {
      return { due: false, dateKey: local.dateKey, reason: 'already_sent' }
    }
  }

  const diff = local.minutesOfDay - targetMin
  if (diff < 0 || diff >= windowMinutes) {
    return { due: false, dateKey: local.dateKey, reason: 'outside_window' }
  }

  return { due: true, dateKey: local.dateKey }
}

/**
 * Determine whether a user is eligible to receive at most 1 gentle push
 * notification today in `timeZone`.
 */
function evaluateGentlePush({ reminderSettings, now, timeZone }) {
  const local = getLocalTimeInfo(now, timeZone)

  if (reminderSettings && reminderSettings.gentlePushEnabled === false) {
    return { eligible: false, dateKey: local.dateKey, reason: 'gentle_push_disabled' }
  }

  if (reminderSettings && reminderSettings.pausedAll === true) {
    return { eligible: false, dateKey: local.dateKey, reason: 'paused_all' }
  }

  if (isWithinQuietHours(local.minutesOfDay, reminderSettings && reminderSettings.quietHours)) {
    return { eligible: false, dateKey: local.dateKey, reason: 'quiet_hours' }
  }

  if (reminderSettings && reminderSettings.lastGentlePushDateKey === local.dateKey) {
    return { eligible: false, dateKey: local.dateKey, reason: 'already_sent' }
  }

  return { eligible: true, dateKey: local.dateKey }
}

module.exports = {
  parseTimeToMinutes,
  getLocalTimeInfo,
  isWithinQuietHours,
  evaluateReminder,
  evaluateGentlePush
}
