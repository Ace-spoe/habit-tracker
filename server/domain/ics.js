const { default: ical } = require('ical-generator')
const { TZDate } = require('@date-fns/tz')
const { isValidDateKey, toDateKey } = require('./dates')
const { parseTimeToMinutes } = require('./reminders')

const ISO_WEEKDAY_TO_ICAL = {
  1: 'MO',
  2: 'TU',
  3: 'WE',
  4: 'TH',
  5: 'FR',
  6: 'SA',
  7: 'SU'
}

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

function mapScheduleToRrule(schedule) {
  switch (schedule.type) {
    case 'daily':
      return { freq: 'DAILY' }
    case 'weekdays': {
      const byDay = (Array.isArray(schedule.days) ? schedule.days : [])
        .map((d) => ISO_WEEKDAY_TO_ICAL[d])
        .filter(Boolean)
      return byDay.length > 0 ? { freq: 'WEEKLY', byDay } : { freq: 'DAILY' }
    }
    case 'timesPerWeek':
      return { freq: 'WEEKLY' }
    case 'timesPerMonth':
      return { freq: 'MONTHLY' }
    default:
      return { freq: 'DAILY' }
  }
}

function buildDescription(habit, schedule) {
  const parts = []
  if (schedule.type === 'timesPerWeek') {
    parts.push(`Goal: ${schedule.target}x per week`)
  } else if (schedule.type === 'timesPerMonth') {
    parts.push(`Goal: ${schedule.target}x per month`)
  }
  if (habit.minVersion) {
    parts.push(`Smaller version: ${habit.minVersion}`)
  }
  return parts.join('\n')
}

function buildEventTiming(habit, todayKey, timeZone) {
  const startKey =
    habit.startDate && isValidDateKey(habit.startDate) ? habit.startDate : todayKey
  const [year, month, day] = startKey.split('-').map(Number)

  const reminderMinutes =
    habit.reminder && habit.reminder.enabled
      ? parseTimeToMinutes(habit.reminder.time)
      : null

  if (reminderMinutes !== null) {
    const hour = Math.floor(reminderMinutes / 60)
    const minute = reminderMinutes % 60
    const start = new TZDate(year, month - 1, day, hour, minute, 0, timeZone)
    const end = new TZDate(start.getTime() + 30 * 60 * 1000, timeZone)
    return { start, end, allDay: false, timezone: timeZone }
  }

  const start = new TZDate(year, month - 1, day, 0, 0, 0, timeZone)
  return { start, allDay: true }
}

/**
 * Pure RFC 5545 ICS generator for active (non-archived) habits.
 */
function buildHabitCalendarIcs({ habits = [], now, timeZone = 'UTC', calendarName = 'HabitFlow Habits' }) {
  const todayKey = toDateKey(now, timeZone)
  const stamp = new Date(now)

  const cal = ical({
    name: calendarName,
    timezone: timeZone
  })

  for (const habit of habits) {
    if (!habit || habit.archivedAt) {
      continue
    }

    const schedule = resolveSchedule(habit)
    const timing = buildEventTiming(habit, todayKey, timeZone)
    const description = buildDescription(habit, schedule)

    cal.createEvent({
      id: `habit-${String(habit._id)}@habitflow`,
      stamp,
      summary: habit.name,
      description: description || undefined,
      repeating: mapScheduleToRrule(schedule),
      ...timing
    })
  }

  return cal.toString()
}

module.exports = {
  buildHabitCalendarIcs,
  mapScheduleToRrule
}
