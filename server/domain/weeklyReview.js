const { computeOverviewStats } = require('./overview')
const { computeStreaks } = require('./streak')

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

function pickWin({ habits, completionRate, completedCount, longestStreak, bestDay }) {
  if (habits.length === 0) {
    return "You're set up for a fresh start—add your first habit whenever you're ready."
  }
  if (completedCount === 0) {
    return 'A fresh week is ahead. Even one small check-in builds momentum.'
  }
  if (completionRate >= 80) {
    return `Strong consistency this week—you completed ${completionRate}% of your scheduled habits.`
  }
  if (longestStreak >= 3) {
    return `You reached a ${longestStreak}-day streak—steady progress adds up.`
  }
  if (bestDay) {
    const noun = bestDay.completed === 1 ? 'check-in' : 'check-ins'
    return `${bestDay.label} was your strongest day with ${bestDay.completed} completed ${noun}.`
  }
  const noun = completedCount === 1 ? 'check-in' : 'check-ins'
  return `You logged ${completedCount} ${noun} this week—every step counts.`
}

function pickSuggestion({ habits, habitStats, completionRate, bestDay }) {
  if (habits.length === 0) {
    return 'Start with one tiny daily habit that takes under two minutes.'
  }

  const struggling = [...habitStats]
    .filter((h) => h.scheduledCount > 0 && h.adherenceRate < 50)
    .sort((a, b) => a.adherenceRate - b.adherenceRate || a.name.localeCompare(b.name))[0]

  if (struggling) {
    if (struggling.minVersion) {
      return `Try leaning on the smaller version of "${struggling.name}" (${struggling.minVersion}) on busy days.`
    }
    return `Consider setting a gentle minimum version for "${struggling.name}" to keep momentum on busy days.`
  }

  if (completionRate === 100) {
    return 'You hit 100% this week—keep the pace comfortable and sustainable.'
  }

  if (bestDay) {
    return `Your ${bestDay.label} routine is working well—see what makes that day easier to repeat.`
  }

  return 'Pick one anchor time each day to check in with your habits.'
}

/**
 * Pure deterministic Weekly Review computation for HabitFlow.
 */
function computeWeeklyReview({ habits = [], completions = [], now, timeZone }) {
  const activeHabits = habits.filter((h) => h && !h.archivedAt)

  const overview = computeOverviewStats({
    habits: activeHabits,
    completions,
    range: 7,
    now,
    timeZone
  })

  const completionsByHabit = new Map()
  for (const c of completions || []) {
    if (!c) continue
    const key = String(c.habitId)
    const list = completionsByHabit.get(key)
    if (list) {
      list.push(c)
    } else {
      completionsByHabit.set(key, [c])
    }
  }

  let longestStreak = 0
  for (const habit of activeHabits) {
    const schedule = resolveSchedule(habit)
    const habitCompletions = completionsByHabit.get(String(habit._id)) || []
    const streaks = computeStreaks({
      schedule,
      completions: habitCompletions,
      now,
      timeZone
    })
    if (streaks.bestStreak > longestStreak) {
      longestStreak = streaks.bestStreak
    }
  }

  const bestDay = overview.bestWeekday
    ? {
        weekday: overview.bestWeekday.weekday,
        label: overview.bestWeekday.label,
        shortLabel: overview.bestWeekday.shortLabel,
        completed: overview.bestWeekday.completed,
        scheduled: overview.bestWeekday.scheduled,
        rate: overview.bestWeekday.rate
      }
    : null

  const win = pickWin({
    habits: activeHabits,
    completionRate: overview.overallRate,
    completedCount: overview.totalCompleted,
    longestStreak,
    bestDay
  })

  const suggestion = pickSuggestion({
    habits: activeHabits,
    habitStats: overview.habits,
    completionRate: overview.overallRate,
    bestDay
  })

  return {
    rangeDays: 7,
    startDateKey: overview.startDate,
    endDateKey: overview.endDate,
    completionRate: overview.overallRate,
    completedCount: overview.totalCompleted,
    scheduledCount: overview.totalScheduled,
    bestDay,
    longestStreak,
    win,
    suggestion
  }
}

module.exports = {
  computeWeeklyReview
}
