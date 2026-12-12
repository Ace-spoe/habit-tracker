const {
  addDaysToDateKey,
  getIsoWeekday,
  getIsoWeekKey,
  getMonthKey
} = require('./dates')

const SCHEDULE_TYPES = new Set(['daily', 'weekdays', 'timesPerWeek', 'timesPerMonth'])

function assertValidSchedule(schedule) {
  if (!schedule || typeof schedule !== 'object' || !SCHEDULE_TYPES.has(schedule.type)) {
    throw new Error(`Invalid schedule type: ${schedule && schedule.type}`)
  }
}

/**
 * Return true if `dateKey` is a scheduled day for `schedule`.
 */
function isScheduledOnDate(schedule, dateKey) {
  assertValidSchedule(schedule)

  switch (schedule.type) {
    case 'daily':
    case 'timesPerWeek':
    case 'timesPerMonth':
      return true
    case 'weekdays': {
      const days = Array.isArray(schedule.days) ? schedule.days : []
      return days.includes(getIsoWeekday(dateKey))
    }
  }
}

/**
 * Return the period key for a dateKey under the given schedule:
 * - timesPerWeek -> `YYYY-Www`
 * - timesPerMonth -> `YYYY-MM`
 * - daily / weekdays -> `YYYY-MM-DD`
 */
function getPeriodKey(schedule, dateKey) {
  assertValidSchedule(schedule)

  switch (schedule.type) {
    case 'timesPerWeek':
      return getIsoWeekKey(dateKey)
    case 'timesPerMonth':
      return getMonthKey(dateKey)
    default:
      return dateKey
  }
}

/**
 * Step backwards by one period for `timesPerWeek` (`YYYY-Www`) or
 * `timesPerMonth` (`YYYY-MM`).
 */
function getPreviousPeriodKey(scheduleType, periodKey) {
  if (scheduleType === 'timesPerWeek') {
    const match = /^(\d{4})-W(\d{2})$/.exec(periodKey)
    if (!match) {
      throw new Error(`Invalid ISO week key: ${periodKey}`)
    }
    const year = Number(match[1])
    const week = Number(match[2])
    // Jan 4 is always in ISO week 1 of `year`
    const jan4 = `${String(year).padStart(4, '0')}-01-04`
    const week1Monday = addDaysToDateKey(jan4, -(getIsoWeekday(jan4) - 1))
    const targetMonday = addDaysToDateKey(week1Monday, (week - 1) * 7)
    const prevMonday = addDaysToDateKey(targetMonday, -7)
    return getIsoWeekKey(prevMonday)
  }

  if (scheduleType === 'timesPerMonth') {
    const match = /^(\d{4})-(\d{2})$/.exec(periodKey)
    if (!match) {
      throw new Error(`Invalid month key: ${periodKey}`)
    }
    const year = Number(match[1])
    const month = Number(match[2])
    if (month === 1) {
      return `${String(year - 1).padStart(4, '0')}-12`
    }
    return `${String(year).padStart(4, '0')}-${String(month - 1).padStart(2, '0')}`
  }

  throw new Error(`getPreviousPeriodKey unsupported for schedule type: ${scheduleType}`)
}

module.exports = {
  isScheduledOnDate,
  getPeriodKey,
  getPreviousPeriodKey
}
