const HabitUser = require('../../models/User')
const { toDateKey } = require('../../domain/dates')
const { isScheduledOnDate } = require('../../domain/schedule')

const SCHEDULE_FREQUENCY_MAP = {
  daily: 'daily',
  weekdays: 'weekly',
  timesPerWeek: 'weekly',
  timesPerMonth: 'monthly'
}

const FREQUENCY_SCHEDULE_MAP = {
  daily: { type: 'daily' },
  weekly: { type: 'timesPerWeek', target: 1 },
  monthly: { type: 'timesPerMonth', target: 1 }
}

/**
 * Look up a user's configured IANA timezone without mutating the database.
 */
async function getUserTimeZone(userId) {
  const user = await HabitUser.findById(userId).select('timezone').lean()
  if (user && typeof user.timezone === 'string' && user.timezone.trim() !== '') {
    return user.timezone.trim()
  }
  return 'UTC'
}

/**
 * Resolve the effective v1 schedule for both v1 and legacy Habit documents.
 */
function getEffectiveSchedule(habit) {
  if (habit.schedule && habit.schedule.type) {
    return habit.schedule
  }
  return FREQUENCY_SCHEDULE_MAP[habit.frequency] || { type: 'daily' }
}

/**
 * Compute today's status flags (`skippedToday`, `dueToday`) for a habit in the user's timeZone.
 */
function computeTodayFlags({ schedule, completions, periodProgress, now, timeZone }) {
  const todayKey = toDateKey(now, timeZone)
  let skippedToday = false
  for (const c of completions || []) {
    if (c && c.dateKey === todayKey && c.status === 'skipped') {
      skippedToday = true
      break
    }
  }
  const targetMet = periodProgress ? periodProgress.completed >= periodProgress.target : false
  const dueToday = isScheduledOnDate(schedule, todayKey) && !targetMet
  return { skippedToday, dueToday }
}

/**
 * Format a Habit document with computed streak fields while stripping legacy stored streak fields.
 */
function formatHabitDto(habit, computed, todayFlags = null, retention = null) {
  const dto = { ...habit }
  delete dto.streak
  delete dto.completedDates
  dto.schedule = getEffectiveSchedule(habit)
  dto.currentStreak = computed.currentStreak
  dto.bestStreak = computed.bestStreak
  dto.doneToday = computed.doneToday
  dto.periodProgress = computed.periodProgress
  if (todayFlags) {
    dto.skippedToday = todayFlags.skippedToday
    dto.dueToday = todayFlags.dueToday
  }
  if (retention) {
    dto.retention = retention
  }
  return dto
}

module.exports = {
  SCHEDULE_FREQUENCY_MAP,
  getUserTimeZone,
  getEffectiveSchedule,
  computeTodayFlags,
  formatHabitDto
}
