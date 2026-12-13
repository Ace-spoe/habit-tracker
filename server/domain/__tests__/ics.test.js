const { buildHabitCalendarIcs, mapScheduleToRrule } = require('../ics')

describe('ics domain generator (T-21)', () => {
  test('maps schedules to RFC 5545 repeating rules', () => {
    expect(mapScheduleToRrule({ type: 'daily' })).toEqual({ freq: 'DAILY' })
    expect(mapScheduleToRrule({ type: 'weekdays', days: [1, 3, 5] })).toEqual({
      freq: 'WEEKLY',
      byDay: ['MO', 'WE', 'FR']
    })
    expect(mapScheduleToRrule({ type: 'timesPerWeek', target: 3 })).toEqual({
      freq: 'WEEKLY'
    })
    expect(mapScheduleToRrule({ type: 'timesPerMonth', target: 4 })).toEqual({
      freq: 'MONTHLY'
    })
  })

  test('generates valid VCALENDAR with active habits only, respecting timezone and special chars', () => {
    const ics = buildHabitCalendarIcs({
      habits: [
        {
          _id: 'h1',
          name: 'Meditate, breathe; relax',
          schedule: { type: 'daily' },
          minVersion: '2 deep breaths',
          startDate: '2026-06-01',
          reminder: { enabled: true, time: '08:30' }
        },
        {
          _id: 'h2',
          name: 'Gym',
          schedule: { type: 'weekdays', days: [1, 3, 5] },
          startDate: '2026-06-01'
        },
        {
          _id: 'h3',
          name: 'Read',
          schedule: { type: 'timesPerWeek', target: 4 },
          startDate: '2026-06-01'
        },
        {
          _id: 'h4',
          name: 'Budget Review',
          schedule: { type: 'timesPerMonth', target: 2 },
          startDate: '2026-06-01'
        },
        {
          _id: 'h5',
          name: 'Archived Habit',
          schedule: { type: 'daily' },
          startDate: '2026-06-01',
          archivedAt: '2026-06-10T00:00:00Z'
        }
      ],
      now: '2026-06-15T12:00:00Z',
      timeZone: 'America/New_York'
    })

    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('VERSION:2.0')
    expect(ics).toContain('X-WR-TIMEZONE:America/New_York')
    expect(ics).toContain('UID:habit-h1@habitflow')
    expect(ics).toContain('SUMMARY:Meditate\\, breathe\\; relax')
    expect(ics).toContain('RRULE:FREQ=DAILY')
    expect(ics).toContain('UID:habit-h2@habitflow')
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR')
    expect(ics).toContain('UID:habit-h3@habitflow')
    expect(ics).toContain('RRULE:FREQ=WEEKLY')
    expect(ics).toContain('UID:habit-h4@habitflow')
    expect(ics).toContain('RRULE:FREQ=MONTHLY')
    expect(ics).not.toContain('Archived Habit')
    expect(ics).not.toContain('habit-h5@habitflow')
    expect(ics).toContain('END:VCALENDAR')
  })

  test('produces valid empty VCALENDAR when user has no active habits', () => {
    const ics = buildHabitCalendarIcs({
      habits: [],
      now: '2026-06-15T12:00:00Z',
      timeZone: 'UTC'
    })

    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('END:VCALENDAR')
    expect(ics).not.toContain('BEGIN:VEVENT')
  })
})
