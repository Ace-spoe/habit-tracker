const { addDaysToDateKey, isValidDateKey, toDateKey } = require('./dates')
const { isScheduledOnDate, getPeriodKey } = require('./schedule')

const AT_RISK_MISSED_STREAK_THRESHOLD = 2
const AT_RISK_RATE_DROP_POINTS = 30
const COMEBACK_MISSED_DAYS_THRESHOLD = 3

const FREQUENCY_SCHEDULE_FALLBACK = {
  daily: { type: 'daily' },
  weekly: { type: 'timesPerWeek', target: 1 },
  monthly: { type: 'timesPerMonth', target: 1 }
}

function resolveSchedule(habit) {
  if (habit && habit.schedule && habit.schedule.type) {
    return habit.schedule
  }
  return FREQUENCY_SCHEDULE_FALLBACK[habit && habit.frequency] || { type: 'daily' }
}

function indexCompletions(completions, todayKey) {
  const statusByDate = new Map()
  let earliestDateKey = null

  for (const item of completions || []) {
    if (!item || typeof item.dateKey !== 'string' || item.dateKey > todayKey) {
      continue
    }
    statusByDate.set(item.dateKey, item.status)
    if (earliestDateKey === null || item.dateKey < earliestDateKey) {
      earliestDateKey = item.dateKey
    }
  }

  return { statusByDate, earliestDateKey }
}

function buildPeriodDoneCounts(schedule, statusByDate) {
  const counts = new Map()
  for (const [dateKey, status] of statusByDate.entries()) {
    if (status !== 'done') continue
    const pKey = getPeriodKey(schedule, dateKey)
    counts.set(pKey, (counts.get(pKey) || 0) + 1)
  }
  return counts
}

function countConsecutiveMissedDays({ schedule, statusByDate, lowerBound, todayKey }) {
  if (!lowerBound || lowerBound > todayKey) {
    return 0
  }

  if (schedule.type === 'weekdays' && (!Array.isArray(schedule.days) || schedule.days.length === 0)) {
    return 0
  }

  const isPeriodSchedule = schedule.type === 'timesPerWeek' || schedule.type === 'timesPerMonth'
  const periodCounts = isPeriodSchedule ? buildPeriodDoneCounts(schedule, statusByDate) : null

  let daysMissed = 0
  let cursor = addDaysToDateKey(todayKey, -1)

  while (cursor >= lowerBound) {
    if (isPeriodSchedule) {
      const pKey = getPeriodKey(schedule, cursor)
      if ((periodCounts.get(pKey) || 0) >= schedule.target) {
        break
      }
      const status = statusByDate.get(cursor)
      if (status === 'done') {
        break
      }
      if (status !== 'skipped') {
        daysMissed += 1
      }
    } else if (isScheduledOnDate(schedule, cursor)) {
      const status = statusByDate.get(cursor)
      if (status === 'done') {
        break
      }
      if (status !== 'skipped') {
        daysMissed += 1
      }
    }

    cursor = addDaysToDateKey(cursor, -1)
  }

  return daysMissed
}

function computeWindowRate({ schedule, statusByDate, startKey, endKey, habitStart }) {
  const effectiveStart = habitStart && habitStart > startKey ? habitStart : startKey
  if (!effectiveStart || effectiveStart > endKey) {
    return { scheduled: 0, rate: 0 }
  }

  let completed = 0
  let scheduled = 0
  let daysInWindow = 0
  let cursor = effectiveStart

  while (cursor <= endKey) {
    daysInWindow += 1
    const status = statusByDate.get(cursor)
    if (schedule.type === 'daily' || schedule.type === 'weekdays') {
      if (isScheduledOnDate(schedule, cursor)) {
        if (status === 'done') {
          completed += 1
          scheduled += 1
        } else if (status !== 'skipped') {
          scheduled += 1
        }
      }
    } else if (status === 'done') {
      completed += 1
    }
    cursor = addDaysToDateKey(cursor, 1)
  }

  if (schedule.type === 'timesPerWeek') {
    scheduled = Math.max(1, Math.round(schedule.target * (daysInWindow / 7)))
  } else if (schedule.type === 'timesPerMonth') {
    scheduled = Math.max(1, Math.round(schedule.target * (daysInWindow / 30)))
  }

  if (scheduled <= 0) {
    return { scheduled: 0, rate: 0 }
  }

  return {
    scheduled,
    rate: Math.min(100, (completed / scheduled) * 100)
  }
}

/**
 * Pure retention evaluation for a single habit in the user's local time zone.
 */
function evaluateHabitRetention({ habit, completions = [], now, timeZone }) {
  if (!habit || habit.archivedAt) {
    return { atRisk: false, needsComeback: false, daysMissed: 0 }
  }

  const todayKey = toDateKey(now, timeZone)
  const schedule = resolveSchedule(habit)
  const { statusByDate, earliestDateKey } = indexCompletions(completions, todayKey)

  const validStart = habit.startDate && isValidDateKey(habit.startDate) ? habit.startDate : null
  const lowerBound = validStart || earliestDateKey

  const daysMissed = countConsecutiveMissedDays({
    schedule,
    statusByDate,
    lowerBound,
    todayKey
  })

  const recentStart = addDaysToDateKey(todayKey, -6)
  const baselineEnd = addDaysToDateKey(todayKey, -7)
  const baselineStart = addDaysToDateKey(todayKey, -34)

  const recentWindow = computeWindowRate({
    schedule,
    statusByDate,
    startKey: recentStart,
    endKey: todayKey,
    habitStart: lowerBound
  })
  const baselineWindow = computeWindowRate({
    schedule,
    statusByDate,
    startKey: baselineStart,
    endKey: baselineEnd,
    habitStart: lowerBound
  })

  const rateDrop =
    baselineWindow.scheduled > 0 && recentWindow.scheduled > 0
      ? baselineWindow.rate - recentWindow.rate
      : 0

  const atRisk =
    daysMissed >= AT_RISK_MISSED_STREAK_THRESHOLD ||
    rateDrop > AT_RISK_RATE_DROP_POINTS

  const todayStatus = statusByDate.get(todayKey)
  const doneOrSkippedToday = todayStatus === 'done' || todayStatus === 'skipped'
  const dismissedToday = habit.comebackDismissedDateKey === todayKey

  const needsComeback =
    daysMissed >= COMEBACK_MISSED_DAYS_THRESHOLD &&
    !dismissedToday &&
    !doneOrSkippedToday

  return {
    atRisk,
    needsComeback,
    daysMissed
  }
}

module.exports = {
  AT_RISK_MISSED_STREAK_THRESHOLD,
  AT_RISK_RATE_DROP_POINTS,
  COMEBACK_MISSED_DAYS_THRESHOLD,
  evaluateHabitRetention
}
