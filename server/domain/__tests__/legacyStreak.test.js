const {
  getDayIndex,
  getPeriodIndex,
  calculateStreak
} = require('../legacyStreak')

describe('legacyStreak', () => {
  describe('getDayIndex', () => {
    test('returns consecutive integer indices for consecutive days', () => {
      const d1 = new Date(2026, 0, 10, 9, 0)
      const d2 = new Date(2026, 0, 11, 23, 59)
      expect(getDayIndex(d2) - getDayIndex(d1)).toBe(1)
    })

    test('returns the same index for different times on the same local day', () => {
      const morning = new Date(2026, 5, 15, 0, 5)
      const night = new Date(2026, 5, 15, 23, 55)
      expect(getDayIndex(morning)).toBe(getDayIndex(night))
    })
  })

  describe('getPeriodIndex', () => {
    test('weekly periods start on Monday', () => {
      const sunday = new Date(2026, 0, 4) // Sunday Jan 4 2026
      const monday = new Date(2026, 0, 5) // Monday Jan 5 2026
      const nextSunday = new Date(2026, 0, 11) // Sunday Jan 11 2026
      expect(getPeriodIndex(monday, 'weekly')).toBe(getPeriodIndex(sunday, 'weekly') + 1)
      expect(getPeriodIndex(nextSunday, 'weekly')).toBe(getPeriodIndex(monday, 'weekly'))
    })

    test('monthly periods increment across months and year boundary', () => {
      const dec = new Date(2025, 11, 31)
      const jan = new Date(2026, 0, 1)
      expect(getPeriodIndex(jan, 'monthly')).toBe(getPeriodIndex(dec, 'monthly') + 1)
    })
  })

  describe('calculateStreak', () => {
    test('returns 0 for empty or non-array completions', () => {
      expect(calculateStreak([], 'daily', new Date(2026, 0, 10))).toBe(0)
      expect(calculateStreak(null, 'daily', new Date(2026, 0, 10))).toBe(0)
    })

    test('counts consecutive daily completions ending today', () => {
      const ref = new Date(2026, 0, 10, 12, 0)
      const dates = [
        new Date(2026, 0, 8, 8, 0),
        new Date(2026, 0, 9, 20, 0),
        new Date(2026, 0, 10, 9, 0)
      ]
      expect(calculateStreak(dates, 'daily', ref)).toBe(3)
    })

    test('keeps streak alive when today is pending (latest is yesterday)', () => {
      const ref = new Date(2026, 0, 10, 12, 0)
      const dates = [
        new Date(2026, 0, 8, 8, 0),
        new Date(2026, 0, 9, 20, 0)
      ]
      expect(calculateStreak(dates, 'daily', ref)).toBe(2)
    })

    test('returns 0 when latest completion is older than yesterday', () => {
      const ref = new Date(2026, 0, 10, 12, 0)
      const dates = [
        new Date(2026, 0, 7, 8, 0),
        new Date(2026, 0, 8, 8, 0)
      ]
      expect(calculateStreak(dates, 'daily', ref)).toBe(0)
    })

    test('deduplicates multiple completions on the same day', () => {
      const ref = new Date(2026, 0, 10, 12, 0)
      const dates = [
        new Date(2026, 0, 9, 8, 0),
        new Date(2026, 0, 9, 21, 0),
        new Date(2026, 0, 10, 9, 0)
      ]
      expect(calculateStreak(dates, 'daily', ref)).toBe(2)
    })

    test('counts consecutive weekly and monthly periods', () => {
      const weeklyRef = new Date(2026, 0, 14) // Wed of week 3
      const weeklyDates = [
        new Date(2026, 0, 1), // Week 1
        new Date(2026, 0, 6), // Week 2
        new Date(2026, 0, 12) // Week 3
      ]
      expect(calculateStreak(weeklyDates, 'weekly', weeklyRef)).toBe(3)

      const monthlyRef = new Date(2026, 2, 5) // March 2026
      const monthlyDates = [
        new Date(2025, 11, 20), // Dec 2025
        new Date(2026, 0, 15), // Jan 2026
        new Date(2026, 1, 10) // Feb 2026 (pending March)
      ]
      expect(calculateStreak(monthlyDates, 'monthly', monthlyRef)).toBe(3)
    })
  })
})
