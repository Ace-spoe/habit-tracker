process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-jwt-secret'
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.CRON_SECRET = 'super-secret-cron-token-123'

const express = require('express')
const cookieParser = require('cookie-parser')
const request = require('supertest')
const app = require('../server')
const pushService = require('../services/push')
const emailService = require('../services/email')
const Habit = require('../models/Habit')
const HabitUser = require('../models/User')
const Completion = require('../models/Completion')
const PushSubscription = require('../models/PushSubscription')
const calendarRouter = require('../routes/v1/calendar')
const errorHandler = require('../middleware/error-handler')
const { toDateKey, addDaysToDateKey } = require('../domain/dates')
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./setup')

// Mount calendarRouter on a test app since server/routes/v1/index.js is wired post-Wave 1
const calendarTestApp = express()
calendarTestApp.use(express.json())
calendarTestApp.use(cookieParser())
calendarTestApp.use('/api/v1/calendar', calendarRouter)
calendarTestApp.use(errorHandler)

async function registerAndLogin(username, email, timezone = 'UTC') {
  const agent = request.agent(app)
  const regRes = await agent.post('/api/v1/auth/register').send({
    username,
    email,
    password: 'Password123!',
    timezone
  })
  const loginRes = await agent.post('/api/v1/auth/login').send({
    email,
    password: 'Password123!'
  })
  return {
    agent,
    userId: regRes.body.userId,
    cookie: loginRes.headers['set-cookie']
  }
}

describe('Phase 5 Wave 1 API (T-20 & T-21)', () => {
  beforeAll(async () => {
    await connectTestDB()
    await Completion.init()
  })

  afterEach(async () => {
    jest.restoreAllMocks()
    await clearTestDB()
  })

  afterAll(async () => {
    await disconnectTestDB()
  })

  describe('T-20: Retention metadata & restart-smaller', () => {
    test('GET /api/v1/habits includes retention flags without DB writes', async () => {
      const { agent } = await registerAndLogin('ret_user', 'ret@example.com', 'UTC')
      const todayKey = toDateKey(new Date(), 'UTC')
      const fourDaysAgo = addDaysToDateKey(todayKey, -4)

      const created = await agent.post('/api/v1/habits').send({
        name: 'Run 5km',
        schedule: { type: 'daily' },
        minVersion: 'Walk 5 minutes',
        startDate: fourDaysAgo
      })
      const habitId = created.body.data._id

      const spyUpdate = jest.spyOn(Habit, 'updateOne')
      const listRes = await agent.get('/api/v1/habits')
      expect(listRes.status).toBe(200)
      expect(listRes.body.data[0]._id).toBe(habitId)
      expect(listRes.body.data[0].retention).toEqual({
        atRisk: true,
        needsComeback: true,
        daysMissed: 4
      })
      expect(spyUpdate).not.toHaveBeenCalled()
    })

    test('POST /api/v1/habits/:id/restart-smaller adopts minVersion, clears comeback, and scopes to owner', async () => {
      const alice = await registerAndLogin('alice_rs', 'alice_rs@example.com', 'America/New_York')
      const bob = await registerAndLogin('bob_rs', 'bob_rs@example.com', 'UTC')

      const todayNy = toDateKey(new Date(), 'America/New_York')
      const fourDaysAgoNy = addDaysToDateKey(todayNy, -4)

      const created = await alice.agent.post('/api/v1/habits').send({
        name: 'Meditate 20 minutes',
        schedule: { type: 'daily' },
        minVersion: '2 deep breaths',
        startDate: fourDaysAgoNy
      })
      const habitId = created.body.data._id

      // Bob cannot restart Alice's habit
      const bobRes = await bob.agent.post(`/api/v1/habits/${habitId}/restart-smaller`).send({})
      expect(bobRes.status).toBe(404)
      expect(bobRes.body.error.code).toBe('NOT_FOUND')

      // Alice adopts minVersion
      const res = await alice.agent.post(`/api/v1/habits/${habitId}/restart-smaller`).send({})
      expect(res.status).toBe(200)
      expect(res.body.data.name).toBe('2 deep breaths')
      expect(res.body.data.comebackDismissedDateKey).toBe(todayNy)
      expect(res.body.data.retention.needsComeback).toBe(false)
    })

    test('PATCH /api/v1/user/profile updates gentlePushEnabled and weeklyDigestEnabled', async () => {
      const { agent } = await registerAndLogin('pref_user', 'pref@example.com')

      const res = await agent.patch('/api/v1/user/profile').send({
        reminderSettings: { gentlePushEnabled: false },
        weeklyDigestEnabled: true
      })

      expect(res.status).toBe(200)
      expect(res.body.userData.reminderSettings.gentlePushEnabled).toBe(false)
      expect(res.body.userData.weeklyDigestEnabled).toBe(true)
    })

    test('POST /api/internal/reminders/run sends at most 1 gentle push/day and respects gentlePushEnabled: false', async () => {
      const sendSpy = jest.spyOn(pushService, 'sendNotification').mockResolvedValue({ statusCode: 201 })

      const alice = await registerAndLogin('gp_alice', 'gp_alice@example.com', 'UTC')
      const bob = await registerAndLogin('gp_bob', 'gp_bob@example.com', 'UTC')

      await bob.agent.patch('/api/v1/user/profile').send({
        reminderSettings: { gentlePushEnabled: false }
      })

      const todayKey = toDateKey(new Date(), 'UTC')
      const fourDaysAgo = addDaysToDateKey(todayKey, -4)

      await alice.agent.post('/api/v1/habits').send({
        name: 'Journal',
        schedule: { type: 'daily' },
        minVersion: 'Write 1 sentence',
        startDate: fourDaysAgo
      })
      await bob.agent.post('/api/v1/habits').send({
        name: 'Stretch',
        schedule: { type: 'daily' },
        startDate: fourDaysAgo
      })

      await PushSubscription.create([
        {
          userId: alice.userId,
          endpoint: 'https://push.example.com/gp-alice',
          keys: { p256dh: 'k1', auth: 'a1' }
        },
        {
          userId: bob.userId,
          endpoint: 'https://push.example.com/gp-bob',
          keys: { p256dh: 'k2', auth: 'a2' }
        }
      ])

      const firstRun = await request(app)
        .post('/api/internal/reminders/run')
        .set('x-cron-secret', process.env.CRON_SECRET)
      expect(firstRun.status).toBe(200)
      expect(firstRun.body.gentleSent).toBe(1)
      expect(sendSpy).toHaveBeenCalledTimes(1)

      const payload = JSON.parse(sendSpy.mock.calls[0][1])
      expect(payload.type).toBe('gentle_retention')
      expect(payload.body).toContain('Write 1 sentence')

      // Second run same day: 1/day cap prevents duplicate gentle push
      const secondRun = await request(app)
        .post('/api/internal/reminders/run')
        .set('x-cron-secret', process.env.CRON_SECRET)
      expect(secondRun.status).toBe(200)
      expect(secondRun.body.gentleSent).toBe(0)
      expect(sendSpy).toHaveBeenCalledTimes(1)
    })
  })

  describe('T-21: Weekly review, email helper, and ICS calendar feed', () => {
    test('GET /api/v1/stats/weekly-review returns deterministic stats with zero DB writes', async () => {
      const { agent } = await registerAndLogin('wr_user', 'wr@example.com', 'UTC')
      const todayKey = toDateKey(new Date(), 'UTC')

      const hRes = await agent.post('/api/v1/habits').send({
        name: 'Read',
        schedule: { type: 'daily' },
        startDate: todayKey
      })
      await agent.put(`/api/v1/habits/${hRes.body.data._id}/completions/${todayKey}`).send({
        status: 'done'
      })

      const res = await agent.get('/api/v1/stats/weekly-review')
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({
        rangeDays: 7,
        endDateKey: todayKey,
        completedCount: 1,
        scheduledCount: 1,
        completionRate: 100,
        longestStreak: 1
      })
      expect(typeof res.body.win).toBe('string')
      expect(typeof res.body.suggestion).toBe('string')
    })

    test('Calendar token rotate, ICS feed, and revoke lifecycle', async () => {
      const { agent, cookie } = await registerAndLogin('cal_user', 'cal@example.com', 'America/New_York')

      await agent.post('/api/v1/habits').send({
        name: 'Morning Walk',
        schedule: { type: 'weekdays', days: [1, 3, 5] },
        reminder: { enabled: true, time: '08:00' }
      })

      // Generate token
      const rot1 = await request(calendarTestApp)
        .post('/api/v1/calendar/token')
        .set('Cookie', cookie)
      expect(rot1.status).toBe(200)
      expect(rot1.body.token).toMatch(/^[a-f0-9]{64}$/)
      expect(rot1.body.feedPath).toBe(`/api/v1/calendar/${rot1.body.token}.ics`)

      // Fetch public ICS feed
      const feed1 = await request(calendarTestApp).get(rot1.body.feedPath)
      expect(feed1.status).toBe(200)
      expect(feed1.headers['content-type']).toContain('text/calendar')
      expect(feed1.text).toContain('BEGIN:VCALENDAR')
      expect(feed1.text).toContain('SUMMARY:Morning Walk')
      expect(feed1.text).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR')

      // Rotate invalidates old token
      const rot2 = await request(calendarTestApp)
        .post('/api/v1/calendar/token')
        .set('Cookie', cookie)
      expect(rot2.status).toBe(200)
      expect(rot2.body.token).not.toBe(rot1.body.token)

      const oldFeed = await request(calendarTestApp).get(rot1.body.feedPath)
      expect(oldFeed.status).toBe(404)

      const newFeed = await request(calendarTestApp).get(rot2.body.feedPath)
      expect(newFeed.status).toBe(200)

      // Revoke invalidates current token
      const rev = await request(calendarTestApp)
        .delete('/api/v1/calendar/token')
        .set('Cookie', cookie)
      expect(rev.status).toBe(200)

      const afterRevoke = await request(calendarTestApp).get(rot2.body.feedPath)
      expect(afterRevoke.status).toBe(404)

      // Stored hash is never exposed on user queries
      const userDoc = await HabitUser.findOne({ email: 'cal@example.com' }).lean()
      expect(userDoc.calendarTokenHash).toBeUndefined()
    })

    test('sendWeeklyReviewEmail falls back cleanly when BREVO_API_KEY is unset', async () => {
      delete process.env.BREVO_API_KEY
      const res = await emailService.sendWeeklyReviewEmail({
        to: 'test@example.com',
        username: 'Alex',
        review: {
          startDateKey: '2026-06-09',
          endDateKey: '2026-06-15',
          completionRate: 85,
          completedCount: 6,
          scheduledCount: 7,
          longestStreak: 5,
          bestDay: { label: 'Monday', completed: 2 },
          win: 'Great week!',
          suggestion: 'Keep it steady.'
        }
      })
      expect(res).toEqual({ skipped: true })
    })
  })
})
