const {
  addDaysToDateKey,
  getIsoWeekday,
  isValidDateKey,
  toDateKey
} = require('./dates')
const { isScheduledOnDate } = require('./schedule')
const { computeStreaks } = require('./streak')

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

function buildCompletionHistoryByHabit(completions, endKey) {
  const listByHabit = new Map()
  const statusByHabit = new Map()

  for (const item of completions || []) {
    if (!item || typeof item.dateKey !== 'string') continue
    if (item.dateKey > endKey) continue
    const key = String(item.habitId)

    let list = listByHabit.get(key)
    if (!list) {
      list = []
      listByHabit.set(key, list)
    }
    list.push({ dateKey: item.dateKey, status: item.status })

    let dateMap = statusByHabit.get(key)
    if (!dateMap) {
      dateMap = new Map()
      statusByHabit.set(key, dateMap)
    }
    dateMap.set(item.dateKey, item.status)
  }

  return { listByHabit, statusByHabit }
}

/**
 * Pure overview analytics computation for HabitFlow.
 * @param {object} params
 * @param {Array<object>} params.habits
 * @param {Array<{habitId: string, dateKey: string, status: 'done'|'skipped'}>} params.completions
 * @param {Array<{habitId: string, dateKey: string, status: 'done'|'skipped'}>} [params.allCompletions]
 * @param {1|7|30|90} params.range
 * @param {Date|string|number} params.now
 * @param {string} params.timeZone
 * @param {string} [params.endDateKey]
 */
function computeOverviewStats({
  habits = [],
  completions = [],
  allCompletions = null,
  range = 30,
  now,
  timeZone,
  endDateKey = null
}) {
  const todayKey = toDateKey(now, timeZone)
  const endKey = endDateKey && isValidDateKey(endDateKey) ? endDateKey : todayKey
  const startKey = addDaysToDateKey(endKey, -(range - 1))
  const byHabit = buildCompletionMapByHabit(completions, startKey, endKey)
  const historySource = allCompletions || completions
  const { listByHabit: historyListByHabit, statusByHabit: historyStatusByHabit } =
    buildCompletionHistoryByHabit(historySource, endKey)

  const weekdayBuckets = WEEKDAY_META.map((meta) => ({
    ...meta,
    completed: 0,
    scheduled: 0
  }))

  const dailyBuckets = new Map()
  if (startKey <= endKey) {
    let dayCursor = startKey
    while (dayCursor <= endKey) {
      dailyBuckets.set(dayCursor, {
        dateKey: dayCursor,
        completed: 0,
        skipped: 0,
        scheduled: 0
      })
      dayCursor = addDaysToDateKey(dayCursor, 1)
    }
  }

  let totalCompleted = 0
  let totalScheduled = 0
  let totalSkipped = 0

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

    if (habitStart <= endKey) {
      let cursor = habitStart
      while (cursor <= endKey) {
        daysInWindow += 1
        const status = statusByDate.get(cursor)
        const wdIndex = getIsoWeekday(cursor) - 1
        const dayBucket = dailyBuckets.get(cursor)

        if (schedule.type === 'daily' || schedule.type === 'weekdays') {
          if (isScheduledOnDate(schedule, cursor)) {
            if (status === 'done') {
              completedCount += 1
              scheduledCount += 1
              weekdayBuckets[wdIndex].completed += 1
              weekdayBuckets[wdIndex].scheduled += 1
              if (dayBucket) {
                dayBucket.completed += 1
                dayBucket.scheduled += 1
              }
            } else if (status === 'skipped') {
              skippedCount += 1
              if (dayBucket) {
                dayBucket.skipped += 1
              }
            } else {
              scheduledCount += 1
              weekdayBuckets[wdIndex].scheduled += 1
              if (dayBucket) {
                dayBucket.scheduled += 1
              }
            }
          }
        } else {
          if (status === 'done') {
            completedCount += 1
            weekdayBuckets[wdIndex].completed += 1
            weekdayBuckets[wdIndex].scheduled += 1
            if (dayBucket) {
              dayBucket.completed += 1
              dayBucket.scheduled += 1
            }
          } else if (status === 'skipped') {
            skippedCount += 1
            if (dayBucket) {
              dayBucket.skipped += 1
            }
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
    totalSkipped += skippedCount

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

  const remaining = Math.max(0, totalScheduled - totalCompleted)
  const pieBreakdown = {
    completed: totalCompleted,
    skipped: totalSkipped,
    remaining,
    total: totalCompleted + totalSkipped + remaining
  }

  const dailySeries = Array.from(dailyBuckets.values()).map((day) => ({
    ...day,
    rate: day.scheduled > 0 ? Math.min(100, Math.round((day.completed / day.scheduled) * 100)) : 0
  }))

  const streakNow = endKey === todayKey ? now : `${endKey}T12:00:00.000Z`
  const streakTimeZone = endKey === todayKey ? timeZone : 'UTC'

  let todayCompleted = 0
  let todayScheduled = 0
  let currentBestStreak = 0
  let allTimeBestStreak = 0

  for (const habit of habits) {
    const habitId = String(habit._id)
    const schedule = resolveSchedule(habit)
    const habitHistory = historyListByHabit.get(habitId) || []
    const streaks = computeStreaks({
      schedule,
      completions: habitHistory,
      now: streakNow,
      timeZone: streakTimeZone
    })

    if (streaks.currentStreak > currentBestStreak) {
      currentBestStreak = streaks.currentStreak
    }
    if (streaks.bestStreak > allTimeBestStreak) {
      allTimeBestStreak = streaks.bestStreak
    }

    const habitStartedByEnd = !(habit.startDate && isValidDateKey(habit.startDate) && habit.startDate > endKey)
    if (!habitStartedByEnd) continue

    const endStatus = (historyStatusByHabit.get(habitId) || new Map()).get(endKey)
    if (schedule.type === 'daily' || schedule.type === 'weekdays') {
      if (isScheduledOnDate(schedule, endKey) && endStatus !== 'skipped') {
        todayScheduled += 1
        if (endStatus === 'done') {
          todayCompleted += 1
        }
      }
    } else {
      const targetMet = streaks.periodProgress
        ? streaks.periodProgress.completed >= streaks.periodProgress.target
        : false
      if (endStatus === 'done') {
        todayCompleted += 1
        todayScheduled += 1
      } else if (endStatus !== 'skipped' && !targetMet) {
        todayScheduled += 1
      }
    }
  }

  const streakSummary = {
    todayCompleted,
    todayScheduled,
    currentBestStreak,
    allTimeBestStreak
  }

  const endWeekday = getIsoWeekday(endKey)
  const sundayOffset = endWeekday === 7 ? 0 : -endWeekday
  const weekSundayKey = addDaysToDateKey(endKey, sundayOffset)
  const weeklyRings = []

  for (let offset = 0; offset < 7; offset += 1) {
    const ringDateKey = addDaysToDateKey(weekSundayKey, offset)
    const wdMeta = WEEKDAY_META[getIsoWeekday(ringDateKey) - 1]
    if (ringDateKey > endKey) {
      weeklyRings.push({
        weekday: wdMeta.weekday,
        shortLabel: wdMeta.shortLabel,
        dateKey: ringDateKey,
        completed: 0,
        scheduled: 0,
        rate: 0
      })
      continue
    }

    let completed = 0
    let scheduled = 0

    for (const habit of habits) {
      const habitStarted = !(habit.startDate && isValidDateKey(habit.startDate) && habit.startDate > ringDateKey)
      if (!habitStarted) continue

      const habitId = String(habit._id)
      const schedule = resolveSchedule(habit)
      const status = (historyStatusByHabit.get(habitId) || new Map()).get(ringDateKey)

      if (schedule.type === 'daily' || schedule.type === 'weekdays') {
        if (isScheduledOnDate(schedule, ringDateKey)) {
          if (status === 'done') {
            completed += 1
            scheduled += 1
          } else if (status !== 'skipped') {
            scheduled += 1
          }
        }
      } else if (status === 'done') {
        completed += 1
        scheduled += 1
      }
    }

    weeklyRings.push({
      weekday: wdMeta.weekday,
      shortLabel: wdMeta.shortLabel,
      dateKey: ringDateKey,
      completed,
      scheduled,
      rate: scheduled > 0 ? Math.min(100, Math.round((completed / scheduled) * 100)) : 0
    })
  }

  return {
    range,
    startDate: startKey,
    endDate: endKey,
    timeZone,
    overallRate,
    totalCompleted,
    totalScheduled,
    bestWeekday,
    weekdays,
    habits: habitStats,
    pieBreakdown,
    streakSummary,
    dailySeries,
    weeklyRings
  }
}

module.exports = {
  computeOverviewStats
}
