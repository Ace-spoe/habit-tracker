const { computeOverviewStats } = require('../overview')

describe('server/domain/overview', () => {
  test('returns zeroed overview when there are no habits', () => {
    const result = computeOverviewStats({
      habits: [],
      completions: [],
      range: 7,
      now: '2026-04-12T12:00:00.000Z',
      timeZone: 'UTC'
    })

    expect(result.range).toBe(7)
    expect(result.startDate).toBe('2026-04-06')
    expect(result.endDate).toBe('2026-04-12')
    expect(result.timeZone).toBe('UTC')
    expect(result.overallRate).toBe(0)
    expect(result.totalCompleted).toBe(0)
    expect(result.totalScheduled).toBe(0)
    expect(result.bestWeekday).toBeNull()
    expect(result.weekdays).toHaveLength(7)
    expect(result.habits).toEqual([])
    expect(result.pieBreakdown).toEqual({ completed: 0, skipped: 0, remaining: 0, total: 0 })
    expect(result.streakSummary).toEqual({
      todayCompleted: 0,
      todayScheduled: 0,
      currentBestStreak: 0,
      allTimeBestStreak: 0
    })
    expect(result.dailySeries).toHaveLength(7)
    expect(result.dailySeries[0]).toEqual({
      dateKey: '2026-04-06',
      completed: 0,
      skipped: 0,
      scheduled: 0,
      rate: 0
    })
    expect(result.weeklyRings).toHaveLength(7)
    expect(result.weeklyRings[0].shortLabel).toBe('Sun')
  })

  test('computes pieBreakdown, streakSummary, dailySeries, weeklyRings, and supports range=1 + endDateKey', () => {
    const habits = [
      {
        _id: 'h1',
        name: 'Read',
        schedule: { type: 'daily' },
        startDate: '2026-12-01'
      },
      {
        _id: 'h2',
        name: 'Run',
        schedule: { type: 'daily' },
        startDate: '2026-12-01'
      },
      {
        _id: 'h3',
        name: 'Stretch',
        schedule: { type: 'daily' },
        startDate: '2026-12-01'
      }
    ]

    // Anchor on Thursday 2026-12-17.
    // Earlier streak on h1: Dec 10, 11, 12, 13, 14 (5 days), missed Dec 15, done Dec 16 & 17 (current 2, best 5)
    // h2: skipped Dec 17
    // h3: pending Dec 17
    const allCompletions = [
      { habitId: 'h1', dateKey: '2026-12-10', status: 'done' },
      { habitId: 'h1', dateKey: '2026-12-11', status: 'done' },
      { habitId: 'h1', dateKey: '2026-12-12', status: 'done' },
      { habitId: 'h1', dateKey: '2026-12-13', status: 'done' },
      { habitId: 'h1', dateKey: '2026-12-14', status: 'done' },
      { habitId: 'h1', dateKey: '2026-12-16', status: 'done' },
      { habitId: 'h1', dateKey: '2026-12-17', status: 'done' },
      { habitId: 'h2', dateKey: '2026-12-17', status: 'skipped' }
    ]

    const dayResult = computeOverviewStats({
      habits,
      completions: allCompletions,
      allCompletions,
      range: 1,
      now: '2026-12-20T12:00:00.000Z',
      timeZone: 'UTC',
      endDateKey: '2026-12-17'
    })

    expect(dayResult.range).toBe(1)
    expect(dayResult.startDate).toBe('2026-12-17')
    expect(dayResult.endDate).toBe('2026-12-17')
    expect(dayResult.pieBreakdown).toEqual({
      completed: 1,
      skipped: 1,
      remaining: 1,
      total: 3
    })
    expect(dayResult.streakSummary).toEqual({
      todayCompleted: 1,
      todayScheduled: 2,
      currentBestStreak: 2,
      allTimeBestStreak: 5
    })
    expect(dayResult.dailySeries).toEqual([
      {
        dateKey: '2026-12-17',
        completed: 1,
        skipped: 1,
        scheduled: 2,
        rate: 50
      }
    ])
    // Sun..Sat week containing Thursday 2026-12-17 is 2026-12-13 .. 2026-12-19
    expect(dayResult.weeklyRings).toHaveLength(7)
    expect(dayResult.weeklyRings[0]).toEqual({
      weekday: 7,
      shortLabel: 'Sun',
      dateKey: '2026-12-13',
      completed: 1,
      scheduled: 3,
      rate: 33
    })
    expect(dayResult.weeklyRings[4]).toEqual({
      weekday: 4,
      shortLabel: 'Thu',
      dateKey: '2026-12-17',
      completed: 1,
      scheduled: 2,
      rate: 50
    })
    expect(dayResult.weeklyRings[6]).toEqual({
      weekday: 6,
      shortLabel: 'Sat',
      dateKey: '2026-12-19',
      completed: 0,
      scheduled: 0,
      rate: 0
    })
  })

  test('computes dailySeries across year boundary cleanly', () => {
    const habits = [
      {
        _id: 'h1',
        name: 'Journal',
        schedule: { type: 'daily' },
        startDate: '2026-12-30'
      }
    ]
    const completions = [
      { habitId: 'h1', dateKey: '2026-12-31', status: 'done' },
      { habitId: 'h1', dateKey: '2027-01-01', status: 'done' }
    ]

    const result = computeOverviewStats({
      habits,
      completions,
      range: 7,
      now: '2027-01-02T12:00:00.000Z',
      timeZone: 'UTC'
    })

    expect(result.startDate).toBe('2026-12-27')
    expect(result.endDate).toBe('2027-01-02')
    expect(result.dailySeries.map((d) => d.dateKey)).toEqual([
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02'
    ])
    expect(result.dailySeries[0].scheduled).toBe(0)
    expect(result.dailySeries[4].completed).toBe(1)
    expect(result.dailySeries[5].completed).toBe(1)
  })

  test('computes 7/30/90-day completion rate and per-habit adherence with skipped days neutral', () => {
    const habits = [
      {
        _id: 'h1',
        name: 'Drink Water',
        schedule: { type: 'daily' },
        minVersion: '1 glass',
        startDate: '2026-04-01'
      },
      {
        _id: 'h2',
        name: 'Workout',
        schedule: { type: 'weekdays', days: [1, 3, 5] }, // Mon, Wed, Fri
        startDate: '2026-04-01'
      }
    ]

    // Window: 2026-04-06 (Mon) to 2026-04-12 (Sun) -> 7 days
    // h1 (daily): 7 days. Mon done, Tue skipped, Wed done, Thu done, Fri missed, Sat done, Sun missed
    //   -> 4 done, 1 skipped (neutral), 6 scheduled => 4/6 = 67%
    // h2 (Mon/Wed/Fri): 3 scheduled days (Mon 06, Wed 08, Fri 10). Mon done, Wed done, Fri missed => 2/3 = 67%
    // Overall: (4 + 2) / (6 + 3) = 6 / 9 = 67%
    const completions = [
      { habitId: 'h1', dateKey: '2026-04-06', status: 'done' },
      { habitId: 'h1', dateKey: '2026-04-07', status: 'skipped' },
      { habitId: 'h1', dateKey: '2026-04-08', status: 'done' },
      { habitId: 'h1', dateKey: '2026-04-09', status: 'done' },
      { habitId: 'h1', dateKey: '2026-04-11', status: 'done' },
      { habitId: 'h2', dateKey: '2026-04-06', status: 'done' },
      { habitId: 'h2', dateKey: '2026-04-08', status: 'done' }
    ]

    const result7 = computeOverviewStats({
      habits,
      completions,
      range: 7,
      now: '2026-04-12T12:00:00.000Z',
      timeZone: 'UTC'
    })

    expect(result7.overallRate).toBe(67)
    expect(result7.totalCompleted).toBe(6)
    expect(result7.totalScheduled).toBe(9)

    const h1Stats = result7.habits.find((h) => h.habitId === 'h1')
    expect(h1Stats).toMatchObject({
      habitId: 'h1',
      name: 'Drink Water',
      minVersion: '1 glass',
      completedCount: 4,
      scheduledCount: 6,
      skippedCount: 1,
      adherenceRate: 67
    })

    const h2Stats = result7.habits.find((h) => h.habitId === 'h2')
    expect(h2Stats).toMatchObject({
      habitId: 'h2',
      name: 'Workout',
      completedCount: 2,
      scheduledCount: 3,
      skippedCount: 0,
      adherenceRate: 67
    })

    // Monday (2/2 = 100%) and Wednesday (2/2 = 100%) tied at 100%, Monday is earliest
    expect(result7.bestWeekday).toMatchObject({
      weekday: 1,
      label: 'Monday',
      shortLabel: 'Mon',
      rate: 100,
      completed: 2,
      scheduled: 2
    })

    // 30-day and 90-day ranges compute valid startDate and rates
    const result30 = computeOverviewStats({
      habits,
      completions,
      range: 30,
      now: '2026-04-12T12:00:00.000Z',
      timeZone: 'UTC'
    })
    expect(result30.startDate).toBe('2026-03-14')
    expect(result30.range).toBe(30)

    const result90 = computeOverviewStats({
      habits,
      completions,
      range: 90,
      now: '2026-04-12T12:00:00.000Z',
      timeZone: 'UTC'
    })
    expect(result90.startDate).toBe('2026-01-13')
    expect(result90.range).toBe(90)
  })

  test('computes best weekday and date window in user timezone', () => {
    // 2026-04-13T02:00:00Z is still Sunday 2026-04-12 in America/New_York (EDT, UTC-4)
    // and Monday 2026-04-13 in Asia/Tokyo (JST, UTC+9)
    const habits = [
      {
        _id: 'h1',
        name: 'Read',
        schedule: { type: 'daily' },
        startDate: '2026-04-06'
      }
    ]
    const completions = [
      { habitId: 'h1', dateKey: '2026-04-12', status: 'done' }
    ]

    const nyResult = computeOverviewStats({
      habits,
      completions,
      range: 7,
      now: '2026-04-13T02:00:00.000Z',
      timeZone: 'America/New_York'
    })

    expect(nyResult.endDate).toBe('2026-04-12')
    expect(nyResult.startDate).toBe('2026-04-06')
    expect(nyResult.bestWeekday).toMatchObject({
      weekday: 7,
      label: 'Sunday',
      rate: 100
    })

    const tokyoResult = computeOverviewStats({
      habits,
      completions,
      range: 7,
      now: '2026-04-13T02:00:00.000Z',
      timeZone: 'Asia/Tokyo'
    })

    expect(tokyoResult.endDate).toBe('2026-04-13')
    expect(tokyoResult.startDate).toBe('2026-04-07')
    expect(tokyoResult.bestWeekday).toMatchObject({
      weekday: 7,
      label: 'Sunday',
      rate: 100
    })
  })

  test('supports timesPerWeek and timesPerMonth schedules', () => {
    const habits = [
      {
        _id: 'h1',
        name: 'Gym',
        schedule: { type: 'timesPerWeek', target: 3 },
        startDate: '2026-04-06'
      },
      {
        _id: 'h2',
        name: 'Review',
        schedule: { type: 'timesPerMonth', target: 4 },
        startDate: '2026-04-06'
      }
    ]

    const completions = [
      { habitId: 'h1', dateKey: '2026-04-06', status: 'done' },
      { habitId: 'h1', dateKey: '2026-04-08', status: 'done' },
      { habitId: 'h1', dateKey: '2026-04-10', status: 'done' },
      { habitId: 'h2', dateKey: '2026-04-07', status: 'done' }
    ]

    const result = computeOverviewStats({
      habits,
      completions,
      range: 7,
      now: '2026-04-12T12:00:00.000Z',
      timeZone: 'UTC'
    })

    const gym = result.habits.find((h) => h.habitId === 'h1')
    expect(gym.adherenceRate).toBe(100)
    expect(gym.completedCount).toBe(3)

    const review = result.habits.find((h) => h.habitId === 'h2')
    expect(review.completedCount).toBe(1)
    expect(review.adherenceRate).toBeGreaterThan(0)
  })
})
