const { computeStreaks } = require('../streak')
const { isScheduledOnDate } = require('../schedule')

describe('schedule domain utilities', () => {
  const cases = [
    { name: 'daily matches Monday', schedule: { type: 'daily' }, dateKey: '2026-04-06', expected: true },
    { name: 'daily matches Sunday', schedule: { type: 'daily' }, dateKey: '2026-04-12', expected: true },
    { name: 'weekdays Mon/Wed/Fri matches Mon', schedule: { type: 'weekdays', days: [1, 3, 5] }, dateKey: '2026-04-06', expected: true },
    { name: 'weekdays Mon/Wed/Fri ignores Tue', schedule: { type: 'weekdays', days: [1, 3, 5] }, dateKey: '2026-04-07', expected: false },
    { name: 'weekdays Mon/Wed/Fri matches Fri', schedule: { type: 'weekdays', days: [1, 3, 5] }, dateKey: '2026-04-10', expected: true },
    { name: 'weekdays Mon/Wed/Fri ignores Sat', schedule: { type: 'weekdays', days: [1, 3, 5] }, dateKey: '2026-04-11', expected: false },
    { name: 'timesPerWeek is always schedulable', schedule: { type: 'timesPerWeek', target: 3 }, dateKey: '2026-04-11', expected: true },
    { name: 'timesPerMonth is always schedulable', schedule: { type: 'timesPerMonth', target: 10 }, dateKey: '2026-04-11', expected: true }
  ]

  test.each(cases)('$name', ({ schedule, dateKey, expected }) => {
    expect(isScheduledOnDate(schedule, dateKey)).toBe(expected)
  })

  test('throws on unknown schedule type', () => {
    expect(() => isScheduledOnDate({ type: 'yearly' }, '2026-04-06')).toThrow()
  })
})

describe('computeStreaks (table-driven)', () => {
  const TZ = 'UTC'
  const makeCompletions = (entries) =>
    entries.map(([dateKey, status = 'done']) => ({ dateKey, status }))

  // Week reference: 2026-04-06 is Mon, 2026-04-07 Tue, 2026-04-08 Wed,
  // 2026-04-09 Thu, 2026-04-10 Fri, 2026-04-11 Sat, 2026-04-12 Sun
  const cases = [
    // --- Worked cases from .agents/skills/habit-domain/SKILL.md ---
    {
      name: '1. SKILL: daily done Mon, Tue, Wed; today Wed done -> current 3, best 3',
      schedule: { type: 'daily' },
      completions: makeCompletions([['2026-04-06'], ['2026-04-07'], ['2026-04-08']]),
      now: '2026-04-08T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 3, bestStreak: 3, doneToday: true, periodProgress: null }
    },
    {
      name: '2. SKILL: daily done Mon, Tue, Wed; today Thu pending -> current 3, best 3',
      schedule: { type: 'daily' },
      completions: makeCompletions([['2026-04-06'], ['2026-04-07'], ['2026-04-08']]),
      now: '2026-04-09T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 3, bestStreak: 3, doneToday: false, periodProgress: null }
    },
    {
      name: '3. SKILL: daily done Mon, Tue; Wed missed; today Thu pending -> current 0, best 2',
      schedule: { type: 'daily' },
      completions: makeCompletions([['2026-04-06'], ['2026-04-07']]),
      now: '2026-04-09T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 0, bestStreak: 2, doneToday: false, periodProgress: null }
    },
    {
      name: '4. SKILL: daily done Mon, skipped Tue, done Wed; today Wed done -> current 2, best 2',
      schedule: { type: 'daily' },
      completions: makeCompletions([
        ['2026-04-06', 'done'],
        ['2026-04-07', 'skipped'],
        ['2026-04-08', 'done']
      ]),
      now: '2026-04-08T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 2, bestStreak: 2, doneToday: true, periodProgress: null }
    },
    {
      name: '5. SKILL: weekdays Mon/Wed/Fri done Mon, Wed, Fri; today Sat -> current 3, best 3',
      schedule: { type: 'weekdays', days: [1, 3, 5] },
      completions: makeCompletions([['2026-04-06'], ['2026-04-08'], ['2026-04-10']]),
      now: '2026-04-11T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 3, bestStreak: 3, doneToday: false, periodProgress: null }
    },
    {
      name: '6. SKILL: timesPerWeek 3: W14 3/3, W15 3/3, W16 1/3 mid-week -> current 2, best 2',
      schedule: { type: 'timesPerWeek', target: 3 },
      completions: makeCompletions([
        ['2026-03-30'], ['2026-04-01'], ['2026-04-03'], // W14: 3/3
        ['2026-04-06'], ['2026-04-08'], ['2026-04-10'], // W15: 3/3
        ['2026-04-13']                                  // W16: 1/3 (Wed 2026-04-15)
      ]),
      now: '2026-04-15T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 2, bestStreak: 2, doneToday: false, periodProgress: { completed: 1, target: 3 } }
    },
    {
      name: '7. SKILL: timesPerWeek 3: W14 3/3, W15 2/3 finished, now W16 -> current 0, best 1',
      schedule: { type: 'timesPerWeek', target: 3 },
      completions: makeCompletions([
        ['2026-03-30'], ['2026-04-01'], ['2026-04-03'], // W14: 3/3
        ['2026-04-06'], ['2026-04-08']                  // W15: 2/3
      ]),
      now: '2026-04-13T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 0, bestStreak: 1, doneToday: false, periodProgress: { completed: 0, target: 3 } }
    },

    // --- Empty / edge cases ---
    {
      name: '8. Empty completions (daily)',
      schedule: { type: 'daily' },
      completions: [],
      now: '2026-04-08T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 0, bestStreak: 0, doneToday: false, periodProgress: null }
    },
    {
      name: '9. Empty completions (timesPerWeek)',
      schedule: { type: 'timesPerWeek', target: 4 },
      completions: [],
      now: '2026-04-08T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 0, bestStreak: 0, doneToday: false, periodProgress: { completed: 0, target: 4 } }
    },
    {
      name: '10. Empty completions (timesPerMonth)',
      schedule: { type: 'timesPerMonth', target: 5 },
      completions: [],
      now: '2026-04-08T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 0, bestStreak: 0, doneToday: false, periodProgress: { completed: 0, target: 5 } }
    },

    // --- Daily variations ---
    {
      name: '11. Daily: only today done -> current 1, best 1',
      schedule: { type: 'daily' },
      completions: makeCompletions([['2026-04-08']]),
      now: '2026-04-08T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 1, bestStreak: 1, doneToday: true, periodProgress: null }
    },
    {
      name: '12. Daily: only today skipped -> current 0, best 0, doneToday false',
      schedule: { type: 'daily' },
      completions: makeCompletions([['2026-04-08', 'skipped']]),
      now: '2026-04-08T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 0, bestStreak: 0, doneToday: false, periodProgress: null }
    },
    {
      name: '13. Daily: multiple consecutive skipped days between dones',
      schedule: { type: 'daily' },
      completions: makeCompletions([
        ['2026-04-05', 'done'],
        ['2026-04-06', 'skipped'],
        ['2026-04-07', 'skipped'],
        ['2026-04-08', 'done']
      ]),
      now: '2026-04-08T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 2, bestStreak: 2, doneToday: true, periodProgress: null }
    },
    {
      name: '14. Daily: today skipped after 2 dones -> current 2, best 2, doneToday false',
      schedule: { type: 'daily' },
      completions: makeCompletions([
        ['2026-04-06', 'done'],
        ['2026-04-07', 'done'],
        ['2026-04-08', 'skipped']
      ]),
      now: '2026-04-08T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 2, bestStreak: 2, doneToday: false, periodProgress: null }
    },
    {
      name: '15. Daily: bestStreak in the past > currentStreak',
      schedule: { type: 'daily' },
      completions: makeCompletions([
        ['2026-04-01'], ['2026-04-02'], ['2026-04-03'], ['2026-04-04'], // 4-day run
        // 2026-04-05 missed
        ['2026-04-06'], ['2026-04-07']                                  // 2-day run
      ]),
      now: '2026-04-08T12:00:00Z', // Wed pending
      timeZone: TZ,
      expected: { currentStreak: 2, bestStreak: 4, doneToday: false, periodProgress: null }
    },
    {
      name: '16. Daily: across DST spring-forward (2026-03-07, 08, 09 in America/New_York)',
      schedule: { type: 'daily' },
      completions: makeCompletions([['2026-03-07'], ['2026-03-08'], ['2026-03-09']]),
      now: '2026-03-09T23:00:00-04:00',
      timeZone: 'America/New_York',
      expected: { currentStreak: 3, bestStreak: 3, doneToday: true, periodProgress: null }
    },
    {
      name: '17. Daily: across DST fall-back (2026-10-31, 11-01, 11-02 in America/New_York)',
      schedule: { type: 'daily' },
      completions: makeCompletions([['2026-10-31'], ['2026-11-01'], ['2026-11-02']]),
      now: '2026-11-02T23:00:00-05:00',
      timeZone: 'America/New_York',
      expected: { currentStreak: 3, bestStreak: 3, doneToday: true, periodProgress: null }
    },
    {
      name: '18. Daily: across leap year Feb 28 -> Feb 29 -> Mar 1',
      schedule: { type: 'daily' },
      completions: makeCompletions([['2024-02-28'], ['2024-02-29'], ['2024-03-01']]),
      now: '2024-03-01T10:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 3, bestStreak: 3, doneToday: true, periodProgress: null }
    },
    {
      name: '19. Daily: across year-end Dec 30 -> Dec 31 -> Jan 1 in UTC+3',
      schedule: { type: 'daily' },
      completions: makeCompletions([['2026-12-30'], ['2026-12-31'], ['2027-01-01']]),
      now: '2026-12-31T22:00:00Z', // 2027-01-01 01:00 in Europe/Istanbul
      timeZone: 'Europe/Istanbul',
      expected: { currentStreak: 3, bestStreak: 3, doneToday: true, periodProgress: null }
    },
    {
      name: '20. Daily: UTC+3 user checks in after midnight local, server UTC is still previous day',
      schedule: { type: 'daily' },
      completions: makeCompletions([['2026-04-08'], ['2026-04-09']]),
      now: '2026-04-08T22:00:00Z', // 2026-04-09 01:00 in Europe/Istanbul
      timeZone: 'Europe/Istanbul',
      expected: { currentStreak: 2, bestStreak: 2, doneToday: true, periodProgress: null }
    },

    // --- Weekdays variations ---
    {
      name: '21. Weekdays Mon/Wed/Fri: Mon done, Wed skipped, Fri pending on Fri -> current 1',
      schedule: { type: 'weekdays', days: [1, 3, 5] },
      completions: makeCompletions([['2026-04-06', 'done'], ['2026-04-08', 'skipped']]),
      now: '2026-04-10T09:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 1, bestStreak: 1, doneToday: false, periodProgress: null }
    },
    {
      name: '22. Weekdays Mon/Wed/Fri: Mon done, Wed missed, Fri done -> current 1, best 1',
      schedule: { type: 'weekdays', days: [1, 3, 5] },
      completions: makeCompletions([['2026-04-06'], ['2026-04-10']]),
      now: '2026-04-10T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 1, bestStreak: 1, doneToday: true, periodProgress: null }
    },
    {
      name: '23. Weekdays weekend-only [6, 7]: Sat & Sun done -> current 2, best 2 on Mon',
      schedule: { type: 'weekdays', days: [6, 7] },
      completions: makeCompletions([['2026-04-11'], ['2026-04-12']]),
      now: '2026-04-13T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 2, bestStreak: 2, doneToday: false, periodProgress: null }
    },
    {
      name: '24. Weekdays: empty days array -> always 0',
      schedule: { type: 'weekdays', days: [] },
      completions: makeCompletions([['2026-04-06']]),
      now: '2026-04-06T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 0, bestStreak: 0, doneToday: true, periodProgress: null }
    },
    {
      name: '25. Weekdays Mon/Wed/Fri: extra completion on unscheduled Tue does not inflate streak',
      schedule: { type: 'weekdays', days: [1, 3, 5] },
      completions: makeCompletions([['2026-04-06'], ['2026-04-07'], ['2026-04-08']]),
      now: '2026-04-08T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 2, bestStreak: 2, doneToday: true, periodProgress: null }
    },

    // --- timesPerWeek variations ---
    {
      name: '26. timesPerWeek 3: current week met (3/3) + 1 prior week met -> current 2, best 2',
      schedule: { type: 'timesPerWeek', target: 3 },
      completions: makeCompletions([
        ['2026-04-06'], ['2026-04-07'], ['2026-04-08'], // W15: 3/3
        ['2026-04-13'], ['2026-04-14'], ['2026-04-15']  // W16: 3/3
      ]),
      now: '2026-04-15T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 2, bestStreak: 2, doneToday: true, periodProgress: { completed: 3, target: 3 } }
    },
    {
      name: '27. timesPerWeek 2: overachieving (4/2) still counts as +1 week',
      schedule: { type: 'timesPerWeek', target: 2 },
      completions: makeCompletions([
        ['2026-04-06'], ['2026-04-07'], ['2026-04-08'], ['2026-04-09']
      ]),
      now: '2026-04-10T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 1, bestStreak: 1, doneToday: false, periodProgress: { completed: 4, target: 2 } }
    },
    {
      name: '28. timesPerWeek 2: skipped completions do not count toward target',
      schedule: { type: 'timesPerWeek', target: 2 },
      completions: makeCompletions([
        ['2026-04-06', 'done'],
        ['2026-04-07', 'skipped'],
        ['2026-04-08', 'skipped']
      ]),
      now: '2026-04-08T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 0, bestStreak: 0, doneToday: false, periodProgress: { completed: 1, target: 2 } }
    },
    {
      name: '29. timesPerWeek 2: across year boundary (2026-W52, 2026-W53, 2027-W01)',
      schedule: { type: 'timesPerWeek', target: 2 },
      completions: makeCompletions([
        ['2026-12-21'], ['2026-12-23'], // 2026-W52
        ['2026-12-28'], ['2027-01-01'], // 2026-W53 (Dec 28 Mon - Jan 3 Sun)
        ['2027-01-04'], ['2027-01-05']  // 2027-W01
      ]),
      now: '2027-01-06T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 3, bestStreak: 3, doneToday: false, periodProgress: { completed: 2, target: 2 } }
    },

    // --- timesPerMonth variations ---
    {
      name: '30. timesPerMonth 3: Jan 3/3, Feb 3/3, Mar 1/3 in progress -> current 2, best 2',
      schedule: { type: 'timesPerMonth', target: 3 },
      completions: makeCompletions([
        ['2026-01-02'], ['2026-01-15'], ['2026-01-31'],
        ['2026-02-01'], ['2026-02-14'], ['2026-02-28'],
        ['2026-03-05']
      ]),
      now: '2026-03-10T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 2, bestStreak: 2, doneToday: false, periodProgress: { completed: 1, target: 3 } }
    },
    {
      name: '31. timesPerMonth 3: Jan 3/3, Feb 2/3 (missed), Mar 3/3 (met) -> current 1, best 1',
      schedule: { type: 'timesPerMonth', target: 3 },
      completions: makeCompletions([
        ['2026-01-02'], ['2026-01-15'], ['2026-01-31'],
        ['2026-02-01'], ['2026-02-14'],
        ['2026-03-01'], ['2026-03-05'], ['2026-03-10']
      ]),
      now: '2026-03-10T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 1, bestStreak: 1, doneToday: true, periodProgress: { completed: 3, target: 3 } }
    },
    {
      name: '32. timesPerMonth 2: across year boundary Dec 2026 -> Jan 2027',
      schedule: { type: 'timesPerMonth', target: 2 },
      completions: makeCompletions([
        ['2026-12-10'], ['2026-12-20'],
        ['2027-01-05'], ['2027-01-15']
      ]),
      now: '2027-01-20T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 2, bestStreak: 2, doneToday: false, periodProgress: { completed: 2, target: 2 } }
    },
    {
      name: '33. timesPerMonth 2: past bestStreak 2, currentStreak 0',
      schedule: { type: 'timesPerMonth', target: 2 },
      completions: makeCompletions([
        ['2025-11-01'], ['2025-11-10'],
        ['2025-12-01'], ['2025-12-10']
        // 2026-01 missed
      ]),
      now: '2026-02-10T12:00:00Z',
      timeZone: TZ,
      expected: { currentStreak: 0, bestStreak: 2, doneToday: false, periodProgress: { completed: 0, target: 2 } }
    }
  ]

  test.each(cases)('$name', ({ schedule, completions, now, timeZone, expected }) => {
    expect(computeStreaks({ schedule, completions, now, timeZone })).toEqual(expected)
  })
})
