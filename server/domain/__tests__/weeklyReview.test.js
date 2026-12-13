const { computeWeeklyReview } = require('../weeklyReview')

describe('weeklyReview domain logic (T-21)', () => {
  test('returns deterministic empty state for a new user with no habits', () => {
    const result = computeWeeklyReview({
      habits: [],
      completions: [],
      now: '2026-06-15T12:00:00Z',
      timeZone: 'America/New_York'
    })

    expect(result).toEqual({
      rangeDays: 7,
      startDateKey: '2026-06-09',
      endDateKey: '2026-06-15',
      completionRate: 0,
      completedCount: 0,
      scheduledCount: 0,
      bestDay: null,
      longestStreak: 0,
      win: expect.any(String),
      suggestion: expect.any(String)
    })
    expect(result.win.length).toBeGreaterThan(0)
    expect(result.suggestion.length).toBeGreaterThan(0)
  })

  test('computes completionRate, bestDay, longestStreak, win, and suggestion deterministically', () => {
    const habits = [
      {
        _id: 'h1',
        name: 'Meditate',
        schedule: { type: 'daily' },
        minVersion: '2 deep breaths',
        startDate: '2026-06-01'
      },
      {
        _id: 'h2',
        name: 'Read',
        schedule: { type: 'daily' },
        minVersion: '1 page',
        startDate: '2026-06-01'
      }
    ]

    // Window: 2026-06-09 (Tue) .. 2026-06-15 (Mon)
    // h1: 7/7 done (100%, streak 7)
    // h2: 1/7 done on 2026-06-15 (14%) -> triggers minVersion suggestion
    const completions = [
      { habitId: 'h1', dateKey: '2026-06-09', status: 'done' },
      { habitId: 'h1', dateKey: '2026-06-10', status: 'done' },
      { habitId: 'h1', dateKey: '2026-06-11', status: 'done' },
      { habitId: 'h1', dateKey: '2026-06-12', status: 'done' },
      { habitId: 'h1', dateKey: '2026-06-13', status: 'done' },
      { habitId: 'h1', dateKey: '2026-06-14', status: 'done' },
      { habitId: 'h1', dateKey: '2026-06-15', status: 'done' },
      { habitId: 'h2', dateKey: '2026-06-15', status: 'done' }
    ]

    const first = computeWeeklyReview({
      habits,
      completions,
      now: '2026-06-15T12:00:00Z',
      timeZone: 'UTC'
    })
    const second = computeWeeklyReview({
      habits,
      completions,
      now: '2026-06-15T12:00:00Z',
      timeZone: 'UTC'
    })

    expect(first).toEqual(second)
    expect(first.rangeDays).toBe(7)
    expect(first.startDateKey).toBe('2026-06-09')
    expect(first.endDateKey).toBe('2026-06-15')
    expect(first.completedCount).toBe(8)
    expect(first.scheduledCount).toBe(14)
    expect(first.completionRate).toBe(57)
    expect(first.longestStreak).toBe(7)
    expect(first.bestDay).toMatchObject({ label: 'Monday', completed: 2 })
    expect(first.suggestion).toContain('Read')
    expect(first.suggestion).toContain('1 page')
  })

  test('respects user timeZone when resolving 7-day window', () => {
    // 2026-06-15T22:00:00Z is 2026-06-16 07:00 in Asia/Tokyo
    const result = computeWeeklyReview({
      habits: [{ _id: 'h1', name: 'Walk', schedule: { type: 'daily' }, startDate: '2026-06-10' }],
      completions: [{ habitId: 'h1', dateKey: '2026-06-16', status: 'done' }],
      now: '2026-06-15T22:00:00Z',
      timeZone: 'Asia/Tokyo'
    })

    expect(result.startDateKey).toBe('2026-06-10')
    expect(result.endDateKey).toBe('2026-06-16')
    expect(result.completedCount).toBe(1)
  })

  test('covers 0 completions, 80%+ win, 100% suggestion, and >=3 streak win branches', () => {
    const habit = { _id: 'h1', name: 'Walk', schedule: { type: 'daily' }, startDate: '2026-06-01' }

    const zeroRes = computeWeeklyReview({
      habits: [habit],
      completions: [],
      now: '2026-06-15T12:00:00Z',
      timeZone: 'UTC'
    })
    expect(zeroRes.completedCount).toBe(0)
    expect(zeroRes.win).toContain('fresh week')
    expect(zeroRes.suggestion).toContain('minimum version')

    const fullCompletions = [
      '2026-06-09', '2026-06-10', '2026-06-11',
      '2026-06-12', '2026-06-13', '2026-06-14', '2026-06-15'
    ].map((dateKey) => ({ habitId: 'h1', dateKey, status: 'done' }))

    const fullRes = computeWeeklyReview({
      habits: [habit],
      completions: fullCompletions,
      now: '2026-06-15T12:00:00Z',
      timeZone: 'UTC'
    })
    expect(fullRes.completionRate).toBe(100)
    expect(fullRes.win).toContain('100%')
    expect(fullRes.suggestion).toContain('100%')

    const streakRes = computeWeeklyReview({
      habits: [habit],
      completions: [
        { habitId: 'h1', dateKey: '2026-06-12', status: 'done' },
        { habitId: 'h1', dateKey: '2026-06-13', status: 'done' },
        { habitId: 'h1', dateKey: '2026-06-14', status: 'done' },
        { habitId: 'h1', dateKey: '2026-06-15', status: 'done' }
      ],
      now: '2026-06-15T12:00:00Z',
      timeZone: 'UTC'
    })
    expect(streakRes.longestStreak).toBe(4)
    expect(streakRes.win).toContain('4-day streak')
    expect(streakRes.suggestion).toContain('routine is working well')
  })
})
