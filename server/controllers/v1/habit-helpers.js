const HabitUser = require('../../models/User')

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
 * Format a Habit document with computed streak fields while stripping legacy stored streak fields.
 */
function formatHabitDto(habit, computed) {
  const dto = { ...habit }
  delete dto.streak
  delete dto.completedDates
  dto.schedule = getEffectiveSchedule(habit)
  dto.currentStreak = computed.currentStreak
  dto.bestStreak = computed.bestStreak
  dto.doneToday = computed.doneToday
  dto.periodProgress = computed.periodProgress
  return dto
}

module.exports = {
  SCHEDULE_FREQUENCY_MAP,
  getUserTimeZone,
  getEffectiveSchedule,
  formatHabitDto
}
