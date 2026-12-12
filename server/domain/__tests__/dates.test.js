const {
  toDateKey,
  addDaysToDateKey,
  getIsoWeekday,
  getIsoWeekKey,
  getMonthKey,
  isWithinBackdateWindow
} = require('../dates')

describe('dates domain utilities', () => {
  describe('toDateKey', () => {
    const cases = [
      {
        name: 'UTC+3 user at 01:00 local Wednesday (22:00 UTC Tuesday)',
        now: '2026-04-08T22:00:00Z',
        timeZone: 'Europe/Istanbul',
        expected: '2026-04-09'
      },
      {
        name: 'UTC user at 22:00 UTC Tuesday stays Tuesday',
        now: '2026-04-08T22:00:00Z',
        timeZone: 'UTC',
        expected: '2026-04-08'
      },
      {
        name: 'America/New_York just before midnight EDT (03:59 UTC next day)',
        now: '2026-06-15T03:59:59Z',
        timeZone: 'America/New_York',
        expected: '2026-06-14'
      },
      {
        name: 'America/New_York just at midnight EDT (04:00 UTC)',
        now: '2026-06-15T04:00:00Z',
        timeZone: 'America/New_York',
        expected: '2026-06-15'
      },
      {
        name: 'DST spring-forward in America/New_York (2026-03-08 07:30 UTC = 03:30 EDT)',
        now: '2026-03-08T07:30:00Z',
        timeZone: 'America/New_York',
        expected: '2026-03-08'
      },
      {
        name: 'DST fall-back in America/New_York (2026-11-01 05:30 UTC = 01:30 EDT)',
        now: '2026-11-01T05:30:00Z',
        timeZone: 'America/New_York',
        expected: '2026-11-01'
      },
      {
        name: 'Year-end boundary: 2026-12-31 23:30 UTC in Europe/Istanbul is 2027-01-01',
        now: '2026-12-31T23:30:00Z',
        timeZone: 'Europe/Istanbul',
        expected: '2027-01-01'
      },
      {
        name: 'Year-end boundary: 2027-01-01 02:00 UTC in America/New_York is 2026-12-31',
        now: '2027-01-01T02:00:00Z',
        timeZone: 'America/New_York',
        expected: '2026-12-31'
      },
      {
        name: 'Accepts Date object as now',
        now: new Date('2026-02-28T23:00:00Z'),
        timeZone: 'UTC',
        expected: '2026-02-28'
      },
      {
        name: 'Accepts numeric timestamp as now',
        now: Date.UTC(2024, 1, 29, 12, 0, 0),
        timeZone: 'UTC',
        expected: '2024-02-29'
      }
    ]

    test.each(cases)('$name', ({ now, timeZone, expected }) => {
      expect(toDateKey(now, timeZone)).toBe(expected)
    })

    test('throws on missing now or timeZone', () => {
      expect(() => toDateKey(null, 'UTC')).toThrow()
      expect(() => toDateKey('2026-01-01T00:00:00Z', '')).toThrow()
      expect(() => toDateKey('invalid-date', 'UTC')).toThrow()
    })
  })

  describe('addDaysToDateKey', () => {
    const cases = [
      { name: 'zero delta', dateKey: '2026-03-08', delta: 0, expected: '2026-03-08' },
      { name: 'DST spring-forward day +1', dateKey: '2026-03-08', delta: 1, expected: '2026-03-09' },
      { name: 'DST fall-back day +1', dateKey: '2026-11-01', delta: 1, expected: '2026-11-02' },
      { name: 'non-leap Feb 28 +1 -> Mar 1', dateKey: '2026-02-28', delta: 1, expected: '2026-03-01' },
      { name: 'leap year Feb 28 +1 -> Feb 29', dateKey: '2024-02-28', delta: 1, expected: '2024-02-29' },
      { name: 'leap year Feb 29 +1 -> Mar 1', dateKey: '2024-02-29', delta: 1, expected: '2024-03-01' },
      { name: 'year-end Dec 31 +1 -> Jan 1', dateKey: '2026-12-31', delta: 1, expected: '2027-01-01' },
      { name: 'year-start Jan 1 -1 -> Dec 31', dateKey: '2027-01-01', delta: -1, expected: '2026-12-31' },
      { name: 'subtract 7 days across month boundary', dateKey: '2026-03-03', delta: -7, expected: '2026-02-24' }
    ]

    test.each(cases)('$name', ({ dateKey, delta, expected }) => {
      expect(addDaysToDateKey(dateKey, delta)).toBe(expected)
    })

    test('throws on invalid dateKey', () => {
      expect(() => addDaysToDateKey('2026-02-29', 1)).toThrow()
      expect(() => addDaysToDateKey('not-a-date', 1)).toThrow()
    })
  })

  describe('getIsoWeekday', () => {
    const cases = [
      { dateKey: '2026-04-06', expected: 1 }, // Monday
      { dateKey: '2026-04-07', expected: 2 }, // Tuesday
      { dateKey: '2026-04-08', expected: 3 }, // Wednesday
      { dateKey: '2026-04-09', expected: 4 }, // Thursday
      { dateKey: '2026-04-10', expected: 5 }, // Friday
      { dateKey: '2026-04-11', expected: 6 }, // Saturday
      { dateKey: '2026-04-12', expected: 7 }  // Sunday
    ]

    test.each(cases)('$dateKey -> ISO weekday $expected', ({ dateKey, expected }) => {
      expect(getIsoWeekday(dateKey)).toBe(expected)
    })
  })

  describe('getIsoWeekKey', () => {
    const cases = [
      { name: 'standard week', dateKey: '2026-04-08', expected: '2026-W15' },
      { name: 'ISO week 1 of 2026 starts on 2025-12-29', dateKey: '2025-12-29', expected: '2026-W01' },
      { name: '2025-12-31 belongs to 2026-W01', dateKey: '2025-12-31', expected: '2026-W01' },
      { name: '2026-01-01 belongs to 2026-W01', dateKey: '2026-01-01', expected: '2026-W01' },
      { name: '2027-01-01 belongs to 2026-W53', dateKey: '2027-01-01', expected: '2026-W53' },
      { name: '2027-01-04 belongs to 2027-W01', dateKey: '2027-01-04', expected: '2027-W01' }
    ]

    test.each(cases)('$name ($dateKey -> $expected)', ({ dateKey, expected }) => {
      expect(getIsoWeekKey(dateKey)).toBe(expected)
    })
  })

  describe('getMonthKey', () => {
    test('extracts YYYY-MM from valid dateKey', () => {
      expect(getMonthKey('2026-02-28')).toBe('2026-02')
      expect(getMonthKey('2024-02-29')).toBe('2024-02')
    })

    test('throws on invalid dateKey', () => {
      expect(() => getMonthKey('2026-13-01')).toThrow()
    })
  })

  describe('isWithinBackdateWindow', () => {
    const now = '2026-04-10T12:00:00Z'
    const timeZone = 'America/New_York' // today = 2026-04-10

    const cases = [
      { name: 'today is allowed', dateKey: '2026-04-10', expected: true },
      { name: 'today - 1 is allowed', dateKey: '2026-04-09', expected: true },
      { name: 'today - 7 is allowed (inclusive boundary)', dateKey: '2026-04-03', expected: true },
      { name: 'today - 8 is rejected', dateKey: '2026-04-02', expected: false },
      { name: 'today + 1 (future) is rejected', dateKey: '2026-04-11', expected: false },
      { name: 'UTC+3 user at 22:00 UTC has shifted today', dateKey: '2026-04-11', customNow: '2026-04-10T22:00:00Z', customTz: 'Europe/Istanbul', expected: true },
      { name: 'UTC+3 user at 22:00 UTC rejects today - 8 in their zone', dateKey: '2026-04-03', customNow: '2026-04-10T22:00:00Z', customTz: 'Europe/Istanbul', expected: false },
      { name: 'invalid dateKey returns false', dateKey: '2026-02-29', expected: false }
    ]

    test.each(cases)('$name', ({ dateKey, customNow, customTz, expected }) => {
      expect(isWithinBackdateWindow(dateKey, customNow || now, customTz || timeZone)).toBe(expected)
    })

    test('supports custom maxDays', () => {
      expect(isWithinBackdateWindow('2026-04-07', now, timeZone, 3)).toBe(true)
      expect(isWithinBackdateWindow('2026-04-06', now, timeZone, 3)).toBe(false)
    })
  })
})
