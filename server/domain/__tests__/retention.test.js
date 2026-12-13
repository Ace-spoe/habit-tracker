const {
  AT_RISK_MISSED_STREAK_THRESHOLD,
  AT_RISK_RATE_DROP_POINTS,
  COMEBACK_MISSED_DAYS_THRESHOLD,
  evaluateHabitRetention
} = require('../retention')

describe('retention domain logic (T-20)', () => {
  test('exports expected threshold constants', () => {
    expect(AT_RISK_MISSED_STREAK_THRESHOLD).toBe(2)
    expect(AT_RISK_RATE_DROP_POINTS).toBe(30)
    expect(COMEBACK_MISSED_DAYS_THRESHOLD).toBe(3)
  })

  describe('evaluateHabitRetention - consecutive missed scheduled days', () => {
    const table = [
      {
        name: 'brand new daily habit with no completions and today startDate',
        habit: { schedule: { type: 'daily' }, startDate: '2026-06-15' },
        completions: [],
        now: '2026-06-15T12:00:00Z',
        timeZone: 'UTC',
        expected: { atRisk: false, needsComeback: false, daysMissed: 0 }
      },
      {
        name: 'daily habit done yesterday and today pending -> 0 missed',
        habit: { schedule: { type: 'daily' }, startDate: '2026-06-10' },
        completions: [{ dateKey: '2026-06-14', status: 'done' }],
        now: '2026-06-15T12:00:00Z',
        timeZone: 'UTC',
        expected: { atRisk: false, needsComeback: false, daysMissed: 0 }
      },
      {
        name: 'daily habit missed 1 day (yesterday) -> not atRisk yet',
        habit: { schedule: { type: 'daily' }, startDate: '2026-06-10' },
        completions: [{ dateKey: '2026-06-13', status: 'done' }],
        now: '2026-06-15T12:00:00Z',
        timeZone: 'UTC',
        expected: { atRisk: false, needsComeback: false, daysMissed: 1 }
      },
      {
        name: 'daily habit missed 2 consecutive days -> atRisk true, needsComeback false',
        habit: { schedule: { type: 'daily' }, startDate: '2026-06-10' },
        completions: [{ dateKey: '2026-06-12', status: 'done' }],
        now: '2026-06-15T12:00:00Z',
        timeZone: 'UTC',
        expected: { atRisk: true, needsComeback: false, daysMissed: 2 }
      },
      {
        name: 'daily habit missed 3 consecutive days -> atRisk true, needsComeback true',
        habit: { schedule: { type: 'daily' }, startDate: '2026-06-10' },
        completions: [{ dateKey: '2026-06-11', status: 'done' }],
        now: '2026-06-15T12:00:00Z',
        timeZone: 'UTC',
        expected: { atRisk: true, needsComeback: true, daysMissed: 3 }
      },
      {
        name: 'skip days are neutral: done Mon, skipped Tue, missed Wed -> 1 missed on Thu',
        habit: { schedule: { type: 'daily' }, startDate: '2026-06-01' },
        completions: [
          { dateKey: '2026-06-15', status: 'done' },
          { dateKey: '2026-06-16', status: 'skipped' }
        ],
        now: '2026-06-18T10:00:00Z', // Thu
        timeZone: 'UTC',
        expected: { atRisk: false, needsComeback: false, daysMissed: 1 }
      },
      {
        name: 'skip days are neutral: missed Tue, skipped Wed, missed Thu -> 2 missed on Fri',
        habit: { schedule: { type: 'daily' }, startDate: '2026-06-01' },
        completions: [
          { dateKey: '2026-06-15', status: 'done' }, // Mon
          { dateKey: '2026-06-17', status: 'skipped' } // Wed
        ],
        now: '2026-06-19T10:00:00Z', // Fri
        timeZone: 'UTC',
        expected: { atRisk: true, needsComeback: false, daysMissed: 2 }
      },
      {
        name: 'weekdays Mon/Wed/Fri: done Mon, missed Wed & Fri -> 2 missed on Sat',
        habit: { schedule: { type: 'weekdays', days: [1, 3, 5] }, startDate: '2026-06-01' },
        completions: [{ dateKey: '2026-06-15', status: 'done' }], // Mon
        now: '2026-06-20T10:00:00Z', // Sat
        timeZone: 'UTC',
        expected: { atRisk: true, needsComeback: false, daysMissed: 2 }
      },
      {
        name: 'weekdays Mon/Wed/Fri: done Fri, checking Mon -> 0 missed (Sat/Sun unscheduled)',
        habit: { schedule: { type: 'weekdays', days: [1, 3, 5] }, startDate: '2026-06-01' },
        completions: [{ dateKey: '2026-06-12', status: 'done' }], // Fri
        now: '2026-06-15T10:00:00Z', // Mon
        timeZone: 'UTC',
        expected: { atRisk: false, needsComeback: false, daysMissed: 0 }
      },
      {
        name: 'comebackDismissedDateKey === todayKey suppresses needsComeback',
        habit: {
          schedule: { type: 'daily' },
          startDate: '2026-06-01',
          comebackDismissedDateKey: '2026-06-15'
        },
        completions: [{ dateKey: '2026-06-10', status: 'done' }],
        now: '2026-06-15T12:00:00Z',
        timeZone: 'UTC',
        expected: { atRisk: true, needsComeback: false, daysMissed: 4 }
      },
      {
        name: 'done today suppresses needsComeback',
        habit: { schedule: { type: 'daily' }, startDate: '2026-06-01' },
        completions: [
          { dateKey: '2026-06-10', status: 'done' },
          { dateKey: '2026-06-15', status: 'done' }
        ],
        now: '2026-06-15T12:00:00Z',
        timeZone: 'UTC',
        expected: { needsComeback: false, daysMissed: 4 }
      },
      {
        name: 'archived habit returns false/0',
        habit: {
          schedule: { type: 'daily' },
          startDate: '2026-06-01',
          archivedAt: '2026-06-10T00:00:00Z'
        },
        completions: [],
        now: '2026-06-15T12:00:00Z',
        timeZone: 'UTC',
        expected: { atRisk: false, needsComeback: false, daysMissed: 0 }
      }
    ]

    test.each(table)('$name', ({ habit, completions, now, timeZone, expected }) => {
      const result = evaluateHabitRetention({ habit, completions, now, timeZone })
      expect(result).toMatchObject(expected)
    })
  })

  describe('evaluateHabitRetention - 7d vs 28d rate drop rule', () => {
    test('flags atRisk when 7-day rate is >30 points below previous 28-day baseline even with <2 consecutive misses', () => {
      // Today: 2026-06-30.
      // Baseline 28-day window: 2026-05-27 .. 2026-06-23 (28 days) -> 28/28 done = 100%
      // Recent 7-day window: 2026-06-24 .. 2026-06-30 (7 days) -> only 2026-06-29 done (1/7 = 14.3%)
      // Note: yesterday (2026-06-29) was done, so daysMissed = 0! Yet rate drop is 85.7 > 30!
      const completions = []
      const { addDaysToDateKey } = require('../dates')
      let d = '2026-05-27'
      while (d <= '2026-06-23') {
        completions.push({ dateKey: d, status: 'done' })
        d = addDaysToDateKey(d, 1)
      }
      completions.push({ dateKey: '2026-06-29', status: 'done' })

      const result = evaluateHabitRetention({
        habit: { schedule: { type: 'daily' }, startDate: '2026-05-01' },
        completions,
        now: '2026-06-30T12:00:00Z',
        timeZone: 'UTC'
      })

      expect(result.daysMissed).toBe(0)
      expect(result.atRisk).toBe(true)
      expect(result.needsComeback).toBe(false)
    })

    test('does not flag rate drop when habit started within the last 7 days (no baseline)', () => {
      const result = evaluateHabitRetention({
        habit: { schedule: { type: 'daily' }, startDate: '2026-06-26' },
        completions: [{ dateKey: '2026-06-29', status: 'done' }],
        now: '2026-06-30T12:00:00Z',
        timeZone: 'UTC'
      })

      expect(result.atRisk).toBe(false)
    })
  })

  describe('evaluateHabitRetention - timesPerWeek & timesPerMonth', () => {
    test('timesPerWeek target met in current week does not count remaining days as missed', () => {
      // 2026-06-15 is Monday, 2026-06-19 is Friday
      const result = evaluateHabitRetention({
        habit: { schedule: { type: 'timesPerWeek', target: 2 }, startDate: '2026-06-01' },
        completions: [
          { dateKey: '2026-06-15', status: 'done' },
          { dateKey: '2026-06-16', status: 'done' }
        ],
        now: '2026-06-19T12:00:00Z',
        timeZone: 'UTC'
      })

      expect(result.daysMissed).toBe(0)
      expect(result.atRisk).toBe(false)
      expect(result.needsComeback).toBe(false)
    })

    test('timesPerMonth target met in current month does not count remaining days as missed', () => {
      const result = evaluateHabitRetention({
        habit: { schedule: { type: 'timesPerMonth', target: 2 }, startDate: '2026-05-01' },
        completions: [
          { dateKey: '2026-06-01', status: 'done' },
          { dateKey: '2026-06-02', status: 'done' }
        ],
        now: '2026-06-15T12:00:00Z',
        timeZone: 'UTC'
      })

      expect(result.daysMissed).toBe(0)
      expect(result.needsComeback).toBe(false)
    })
  })

  describe('evaluateHabitRetention - DST, month/year boundaries, and time zones', () => {
    test('handles DST spring-forward and year-end boundary in America/New_York', () => {
      // 2026-01-02T03:00:00Z is 2026-01-01 22:00 EST in America/New_York
      const yearEndResult = evaluateHabitRetention({
        habit: { schedule: { type: 'daily' }, startDate: '2025-12-28' },
        completions: [{ dateKey: '2025-12-28', status: 'done' }],
        now: '2026-01-02T03:00:00Z', // local today = 2026-01-01
        timeZone: 'America/New_York'
      })
      // Missed: Dec 29, Dec 30, Dec 31 -> 3 days
      expect(yearEndResult).toMatchObject({
        atRisk: true,
        needsComeback: true,
        daysMissed: 3
      })

      // DST spring-forward: 2026-03-08 in America/New_York
      const dstResult = evaluateHabitRetention({
        habit: { schedule: { type: 'daily' }, startDate: '2026-03-05' },
        completions: [{ dateKey: '2026-03-06', status: 'done' }],
        now: '2026-03-09T12:00:00Z',
        timeZone: 'America/New_York'
      })
      // Missed: Mar 7, Mar 8 -> 2 days
      expect(dstResult).toMatchObject({
        atRisk: true,
        needsComeback: false,
        daysMissed: 2
      })
    })
  })
})
