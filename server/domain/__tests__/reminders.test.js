const {
  evaluateReminder,
  evaluateGentlePush,
  isWithinQuietHours,
  getLocalTimeInfo
} = require('../reminders')

describe('reminders domain logic (T-15)', () => {
  describe('getLocalTimeInfo', () => {
    test('resolves dateKey, isoWeekday, time, and minutesOfDay in user timeZone', () => {
      // 2026-06-14T23:02:00Z is Sunday UTC, but Monday 2026-06-15 08:02 in Asia/Tokyo (UTC+9)
      const info = getLocalTimeInfo('2026-06-14T23:02:00Z', 'Asia/Tokyo')
      expect(info).toEqual({
        dateKey: '2026-06-15',
        isoWeekday: 1,
        time: '08:02',
        minutesOfDay: 8 * 60 + 2
      })
    })
  })

  describe('isWithinQuietHours', () => {
    test('handles same-day quiet hours range (13:00-15:00)', () => {
      const quietHours = { enabled: true, start: '13:00', end: '15:00' }
      expect(isWithinQuietHours(12 * 60 + 59, quietHours)).toBe(false)
      expect(isWithinQuietHours(13 * 60, quietHours)).toBe(true)
      expect(isWithinQuietHours(14 * 60 + 59, quietHours)).toBe(true)
      expect(isWithinQuietHours(15 * 60, quietHours)).toBe(false)
    })

    test('handles overnight wrap quiet hours (22:00-07:00)', () => {
      const quietHours = { enabled: true, start: '22:00', end: '07:00' }
      expect(isWithinQuietHours(21 * 60 + 59, quietHours)).toBe(false)
      expect(isWithinQuietHours(22 * 60, quietHours)).toBe(true)
      expect(isWithinQuietHours(23 * 60 + 30, quietHours)).toBe(true)
      expect(isWithinQuietHours(0 * 60 + 30, quietHours)).toBe(true)
      expect(isWithinQuietHours(6 * 60 + 59, quietHours)).toBe(true)
      expect(isWithinQuietHours(7 * 60, quietHours)).toBe(false)
    })

    test('returns false when quiet hours are disabled', () => {
      const quietHours = { enabled: false, start: '22:00', end: '07:00' }
      expect(isWithinQuietHours(23 * 60 + 30, quietHours)).toBe(false)
    })
  })

  describe('evaluateReminder across time zones and DST', () => {
    test('evaluates due window across America/New_York, Europe/Berlin, and Asia/Tokyo', () => {
      const reminder = { enabled: true, time: '08:00', weekdays: [1] }

      // America/New_York EDT (UTC-4): 2026-06-15 (Mon) 08:02 EDT = 12:02 UTC
      expect(
        evaluateReminder({
          reminder,
          now: '2026-06-15T12:02:00Z',
          timeZone: 'America/New_York'
        })
      ).toMatchObject({ due: true, dateKey: '2026-06-15' })

      // Outside 5-min window (08:05 EDT = 12:05 UTC)
      expect(
        evaluateReminder({
          reminder,
          now: '2026-06-15T12:05:00Z',
          timeZone: 'America/New_York'
        })
      ).toMatchObject({ due: false, reason: 'outside_window' })

      // Europe/Berlin CEST (UTC+2): 2026-06-15 (Mon) 08:04 CEST = 06:04 UTC
      expect(
        evaluateReminder({
          reminder,
          now: '2026-06-15T06:04:00Z',
          timeZone: 'Europe/Berlin'
        })
      ).toMatchObject({ due: true, dateKey: '2026-06-15' })

      // Asia/Tokyo JST (UTC+9): 2026-06-15 (Mon) 08:00 JST = 2026-06-14 23:00 UTC
      expect(
        evaluateReminder({
          reminder,
          now: '2026-06-14T23:00:00Z',
          timeZone: 'Asia/Tokyo'
        })
      ).toMatchObject({ due: true, dateKey: '2026-06-15' })
    })

    test('handles DST spring-forward in America/New_York (2026-03-08 02:00 -> 03:00)', () => {
      // 2026-03-08T06:58:00Z = 01:58 EST
      expect(
        evaluateReminder({
          reminder: { enabled: true, time: '01:55' },
          now: '2026-03-08T06:58:00Z',
          timeZone: 'America/New_York'
        })
      ).toMatchObject({ due: true, dateKey: '2026-03-08' })

      // 2026-03-08T07:02:00Z = 03:02 EDT (02:00-02:59 skipped)
      expect(
        evaluateReminder({
          reminder: { enabled: true, time: '03:00' },
          now: '2026-03-08T07:02:00Z',
          timeZone: 'America/New_York'
        })
      ).toMatchObject({ due: true, dateKey: '2026-03-08' })
    })

    test('handles DST fall-back in America/New_York (2026-11-01 02:00 -> 01:00) with same-day deduplication', () => {
      // First 01:30 (EDT): 2026-11-01T05:30:00Z
      expect(
        evaluateReminder({
          reminder: { enabled: true, time: '01:30' },
          now: '2026-11-01T05:30:00Z',
          timeZone: 'America/New_York'
        })
      ).toMatchObject({ due: true, dateKey: '2026-11-01' })

      // Second 01:30 (EST): 2026-11-01T06:30:00Z — already sent on 2026-11-01
      expect(
        evaluateReminder({
          reminder: {
            enabled: true,
            time: '01:30',
            lastSentDateKey: '2026-11-01',
            lastSentAt: '2026-11-01T05:30:00Z'
          },
          now: '2026-11-01T06:30:00Z',
          timeZone: 'America/New_York'
        })
      ).toMatchObject({ due: false, reason: 'already_sent' })
    })

    test('respects pausedAll, quiet hours, weekday filtering, disabled state, and same-day dedupe', () => {
      const now = '2026-06-15T12:01:00Z' // Monday 08:01 EDT in America/New_York
      const timeZone = 'America/New_York'

      expect(
        evaluateReminder({
          reminder: { enabled: false, time: '08:00' },
          now,
          timeZone
        })
      ).toMatchObject({ due: false, reason: 'disabled' })

      expect(
        evaluateReminder({
          reminder: { enabled: true, time: '08:00' },
          reminderSettings: { pausedAll: true },
          now,
          timeZone
        })
      ).toMatchObject({ due: false, reason: 'paused_all' })

      expect(
        evaluateReminder({
          reminder: { enabled: true, time: '08:00' },
          reminderSettings: {
            pausedAll: false,
            quietHours: { enabled: true, start: '22:00', end: '09:00' }
          },
          now,
          timeZone
        })
      ).toMatchObject({ due: false, reason: 'quiet_hours' })

      expect(
        evaluateReminder({
          reminder: { enabled: true, time: '08:00', weekdays: [2, 4] }, // Tue/Thu only
          now,
          timeZone
        })
      ).toMatchObject({ due: false, reason: 'wrong_weekday' })

      expect(
        evaluateReminder({
          reminder: {
            enabled: true,
            time: '08:00',
            lastSentDateKey: '2026-06-14' // yesterday
          },
          now,
          timeZone
        })
      ).toMatchObject({ due: true, dateKey: '2026-06-15' })

      expect(
        evaluateReminder({
          reminder: {
            enabled: true,
            time: '08:00',
            lastSentAt: '2026-06-15T12:00:00Z' // earlier today
          },
          now,
          timeZone
        })
      ).toMatchObject({ due: false, reason: 'already_sent' })
    })
  })

  describe('evaluateGentlePush (T-20)', () => {
    test('allows 1 gentle push per local day when enabled and not paused/quiet', () => {
      const now = '2026-06-15T14:00:00Z' // 10:00 EDT in America/New_York
      const timeZone = 'America/New_York'

      expect(
        evaluateGentlePush({ reminderSettings: {}, now, timeZone })
      ).toEqual({ eligible: true, dateKey: '2026-06-15' })

      expect(
        evaluateGentlePush({
          reminderSettings: { gentlePushEnabled: true, lastGentlePushDateKey: '2026-06-14' },
          now,
          timeZone
        })
      ).toEqual({ eligible: true, dateKey: '2026-06-15' })
    })

    test('blocks gentle push when disabled, pausedAll, quietHours, or already sent today', () => {
      const now = '2026-06-15T14:00:00Z' // 10:00 EDT
      const timeZone = 'America/New_York'

      expect(
        evaluateGentlePush({
          reminderSettings: { gentlePushEnabled: false },
          now,
          timeZone
        })
      ).toMatchObject({ eligible: false, reason: 'gentle_push_disabled' })

      expect(
        evaluateGentlePush({
          reminderSettings: { pausedAll: true },
          now,
          timeZone
        })
      ).toMatchObject({ eligible: false, reason: 'paused_all' })

      expect(
        evaluateGentlePush({
          reminderSettings: { quietHours: { enabled: true, start: '09:00', end: '11:00' } },
          now,
          timeZone
        })
      ).toMatchObject({ eligible: false, reason: 'quiet_hours' })

      expect(
        evaluateGentlePush({
          reminderSettings: { lastGentlePushDateKey: '2026-06-15' },
          now,
          timeZone
        })
      ).toMatchObject({ eligible: false, reason: 'already_sent' })
    })
  })
})
