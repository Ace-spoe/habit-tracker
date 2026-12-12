const { addDaysToDateKey, toDateKey } = require('./dates')
const { isScheduledOnDate, getPeriodKey, getPreviousPeriodKey } = require('./schedule')

/**
 * Build a map of dateKey -> status for completions on or before `todayKey`.
 * Returns { statusByDate, earliestDateKey }.
 */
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

function computeDayBasedStreaks({ schedule, statusByDate, earliestDateKey, todayKey }) {
  const doneToday = statusByDate.get(todayKey) === 'done'

  if (earliestDateKey === null) {
    return { currentStreak: 0, bestStreak: 0, doneToday, periodProgress: null }
  }

  if (schedule.type === 'weekdays' && (!Array.isArray(schedule.days) || schedule.days.length === 0)) {
    return { currentStreak: 0, bestStreak: 0, doneToday, periodProgress: null }
  }

  // 1. Current streak: start at today, walk backwards to earliestDateKey
  let currentStreak = 0
  if (isScheduledOnDate(schedule, todayKey) && statusByDate.get(todayKey) === 'done') {
    currentStreak = 1
  }

  let cursor = addDaysToDateKey(todayKey, -1)
  while (cursor >= earliestDateKey) {
    if (isScheduledOnDate(schedule, cursor)) {
      const status = statusByDate.get(cursor)
      if (status === 'done') {
        currentStreak += 1
      } else if (status !== 'skipped') {
        break
      }
    }
    cursor = addDaysToDateKey(cursor, -1)
  }

  // 2. Best streak: walk forward from earliestDateKey to todayKey
  let bestStreak = 0
  let running = 0
  let forward = earliestDateKey
  while (forward <= todayKey) {
    if (isScheduledOnDate(schedule, forward)) {
      const status = statusByDate.get(forward)
      if (status === 'done') {
        running += 1
        if (running > bestStreak) {
          bestStreak = running
        }
      } else if (status !== 'skipped') {
        running = 0
      }
    }
    forward = addDaysToDateKey(forward, 1)
  }

  return { currentStreak, bestStreak, doneToday, periodProgress: null }
}

function computePeriodBasedStreaks({ schedule, statusByDate, todayKey }) {
  const doneToday = statusByDate.get(todayKey) === 'done'
  const target = schedule.target
  const currentPeriodKey = getPeriodKey(schedule, todayKey)

  const countsByPeriod = new Map()
  let earliestPeriodKey = null

  for (const [dateKey, status] of statusByDate.entries()) {
    if (status !== 'done') {
      continue
    }
    const pKey = getPeriodKey(schedule, dateKey)
    countsByPeriod.set(pKey, (countsByPeriod.get(pKey) || 0) + 1)
    if (earliestPeriodKey === null || pKey < earliestPeriodKey) {
      earliestPeriodKey = pKey
    }
  }

  const currentCompleted = countsByPeriod.get(currentPeriodKey) || 0
  const periodProgress = { completed: currentCompleted, target }

  if (earliestPeriodKey === null) {
    return { currentStreak: 0, bestStreak: 0, doneToday, periodProgress }
  }

  // 1. Current streak: current period adds +1 once target is met, never breaks streak
  let currentStreak = currentCompleted >= target ? 1 : 0
  let cursor = getPreviousPeriodKey(schedule.type, currentPeriodKey)
  while (cursor >= earliestPeriodKey) {
    if ((countsByPeriod.get(cursor) || 0) >= target) {
      currentStreak += 1
    } else {
      break
    }
    cursor = getPreviousPeriodKey(schedule.type, cursor)
  }

  // 2. Best streak: walk backwards from currentPeriodKey to earliestPeriodKey
  let bestStreak = 0
  let running = 0
  let scan = currentPeriodKey
  while (scan >= earliestPeriodKey) {
    if ((countsByPeriod.get(scan) || 0) >= target) {
      running += 1
      if (running > bestStreak) {
        bestStreak = running
      }
    } else if (scan !== currentPeriodKey) {
      running = 0
    }
    scan = getPreviousPeriodKey(schedule.type, scan)
  }

  return { currentStreak, bestStreak, doneToday, periodProgress }
}

/**
 * Pure streak engine for HabitFlow.
 * @param {object} params
 * @param {object} params.schedule
 * @param {Array<{dateKey: string, status: 'done'|'skipped'}>} params.completions
 * @param {Date|string|number} params.now
 * @param {string} params.timeZone
 * @returns {{ currentStreak: number, bestStreak: number, doneToday: boolean, periodProgress: { completed: number, target: number } | null }}
 */
function computeStreaks({ schedule, completions, now, timeZone }) {
  const todayKey = toDateKey(now, timeZone)
  const { statusByDate, earliestDateKey } = indexCompletions(completions, todayKey)

  if (schedule.type === 'timesPerWeek' || schedule.type === 'timesPerMonth') {
    return computePeriodBasedStreaks({ schedule, statusByDate, todayKey })
  }

  return computeDayBasedStreaks({ schedule, statusByDate, earliestDateKey, todayKey })
}

module.exports = {
  computeStreaks
}
