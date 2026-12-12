const {
  addDaysToDateKey,
  getIsoWeekday,
  isValidDateKey,
  toDateKey
} = require('./dates')
const { isScheduledOnDate } = require('./schedule')

const WEEKDAY_META = [
  { weekday: 1, label: 'Monday', shortLabel: 'Mon' },
  { weekday: 2, label: 'Tuesday', shortLabel: 'Tue' },
  { weekday: 3, label: 'Wednesday', shortLabel: 'Wed' },
  { weekday: 4, label: 'Thursday', shortLabel: 'Thu' },
  { weekday: 5, label: 'Friday', shortLabel: 'Fri' },
  { weekday: 6, label: 'Saturday', shortLabel: 'Sat' },
  { weekday: 7, label: 'Sunday', shortLabel: 'Sun' }
]

const FREQUENCY_SCHEDULE_FALLBACK = {
  daily: { type: 'daily' },
  weekly: { type: 'timesPerWeek', target: 1 },
  monthly: { type: 'timesPerMonth', target: 1 }
}

function resolveSchedule(habit) {
  if (habit.schedule && habit.schedule.type) {
    return habit.schedule
  }
  return FREQUENCY_SCHEDULE_FALLBACK[habit.frequency] || { type: 'daily' }
}

function buildCompletionMapByHabit(completions, startKey, endKey) {
  const byHabit = new Map()
  for (const item of completions || []) {
    if (!item || typeof item.dateKey !== 'string') continue
    if (item.dateKey < startKey || item.dateKey > endKey) continue
    const key = String(item.habitId)
    let dateMap = byHabit.get(key)
    if (!dateMap) {
      dateMap = new Map()
      byHabit.set(key, dateMap)
    }
    dateMap.set(item.dateKey, item.status)
  }
  return byHabit
}

/**
 * Pure overview analytics computation for HabitFlow.
 * @param {object} params
 * @param {Array<object>} params.habits
 * @param {Array<{habitId: string, dateKey: string, status: 'done'|'skipped'}>} params.completions
 * @param {7|30|90} params.range
 * @param {Date|string|number} params.now
 * @param {string} params.timeZone
 */
function computeOverviewStats({ habits = [], completions = [], range = 30, now, timeZone }) {
  const todayKey = toDateKey(now, timeZone)
  const startKey = addDaysToDateKey(todayKey, -(range - 1))
  const byHabit = buildCompletionMapByHabit(completions, startKey, todayKey)

  const weekdayBuckets = WEEKDAY_META.map((meta) => ({
    ...meta,
    completed: 0,
    scheduled: 0
  }))

  let totalCompleted = 0
  let totalScheduled = 0

  const habitStats = habits.map((habit) => {
    const habitId = String(habit._id)
    const schedule = resolveSchedule(habit)
    const statusByDate = byHabit.get(habitId) || new Map()
    const habitStart =
      habit.startDate && isValidDateKey(habit.startDate) && habit.startDate > startKey
        ? habit.startDate
        : startKey

    let completedCount = 0
    let scheduledCount = 0
    let skippedCount = 0
    let daysInWindow = 0

    if (habitStart <= todayKey) {
      let cursor = habitStart
      while (cursor <= todayKey) {
        daysInWindow += 1
        const status = statusByDate.get(cursor)
        const wdIndex = getIsoWeekday(cursor) - 1

        if (schedule.type === 'daily' || schedule.type === 'weekdays') {
          if (isScheduledOnDate(schedule, cursor)) {
            if (status === 'done') {
              completedCount += 1
              scheduledCount += 1
              weekdayBuckets[wdIndex].completed += 1
              weekdayBuckets[wdIndex].scheduled += 1
            } else if (status === 'skipped') {
              skippedCount += 1
            } else {
              scheduledCount += 1
              weekdayBuckets[wdIndex].scheduled += 1
            }
          }
        } else {
          if (status === 'done') {
            completedCount += 1
            weekdayBuckets[wdIndex].completed += 1
            weekdayBuckets[wdIndex].scheduled += 1
          } else if (status === 'skipped') {
            skippedCount += 1
          }
        }

        cursor = addDaysToDateKey(cursor, 1)
      }

      if (schedule.type === 'timesPerWeek') {
        scheduledCount = Math.max(1, Math.round(schedule.target * (daysInWindow / 7)))
      } else if (schedule.type === 'timesPerMonth') {
        scheduledCount = Math.max(1, Math.round(schedule.target * (daysInWindow / 30)))
      }
    }

    const adherenceRate =
      scheduledCount > 0
        ? Math.min(100, Math.round((completedCount / scheduledCount) * 100))
        : 0

    totalCompleted += completedCount
    totalScheduled += scheduledCount

    return {
      habitId,
      name: habit.name,
      minVersion: habit.minVersion || null,
      schedule,
      adherenceRate,
      completedCount,
      scheduledCount,
      skippedCount
    }
  })

  habitStats.sort((a, b) => {
    if (b.adherenceRate !== a.adherenceRate) return b.adherenceRate - a.adherenceRate
    if (b.completedCount !== a.completedCount) return b.completedCount - a.completedCount
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  })

  const weekdays = weekdayBuckets.map((bucket) => ({
    ...bucket,
    rate: bucket.scheduled > 0 ? Math.min(100, Math.round((bucket.completed / bucket.scheduled) * 100)) : 0
  }))

  let bestWeekday = null
  for (const wd of weekdays) {
    if (wd.completed === 0) continue
    if (
      !bestWeekday ||
      wd.rate > bestWeekday.rate ||
      (wd.rate === bestWeekday.rate && wd.completed > bestWeekday.completed)
    ) {
      bestWeekday = wd
    }
  }

  const overallRate =
    totalScheduled > 0
      ? Math.min(100, Math.round((totalCompleted / totalScheduled) * 100))
      : 0

  return {
    range,
    startDate: startKey,
    endDate: todayKey,
    timeZone,
    overallRate,
    totalCompleted,
    totalScheduled,
    bestWeekday,
    weekdays,
    habits: habitStats
  }
}

module.exports = {
  computeOverviewStats
}
