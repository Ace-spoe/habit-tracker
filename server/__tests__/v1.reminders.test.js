process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-jwt-secret'
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.CRON_SECRET = 'super-secret-cron-token-123'

const request = require('supertest')
const pushService = require('../services/push')
const app = require('../server')
const Habit = require('../models/Habit')
const Completion = require('../models/Completion')
const PushSubscription = require('../models/PushSubscription')
const { toDateKey } = require('../domain/dates')
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./setup')

describe('Reminders & Push Subscriptions API v1 (T-15)', () => {
  beforeAll(async () => {
    await connectTestDB()
  })

  afterEach(async () => {
    jest.restoreAllMocks()
    await clearTestDB()
  })

  afterAll(async () => {
    await disconnectTestDB()
  })

  async function registerAndLogin(overrides = {}) {
    const creds = {
      username: overrides.username || 'rem_user',
      email: overrides.email || 'rem_user@example.com',
      password: overrides.password || 'Password123!',
      timezone: overrides.timezone || 'UTC'
    }

    const regRes = await request(app).post('/api/v1/auth/register').send(creds)
    expect(regRes.status).toBe(201)

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: creds.email,
      password: creds.password
    })
    expect(loginRes.status).toBe(200)

    return {
      userId: regRes.body.userId,
      cookie: loginRes.headers['set-cookie']
    }
  }

  function currentHhMmInZone(now, timeZone) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(now)
    const hour = parts.find((p) => p.type === 'hour').value
    const minute = parts.find((p) => p.type === 'minute').value
    return `${hour === '24' ? '00' : hour}:${minute}`
  }

  describe('Push subscription endpoints', () => {
    test('requires authentication on POST and DELETE /api/v1/push/subscribe', async () => {
      const postRes = await request(app)
        .post('/api/v1/push/subscribe')
        .send({
          endpoint: 'https://push.example.com/sub/1',
          keys: { p256dh: 'key1', auth: 'auth1' }
        })
      expect(postRes.status).toBe(401)
      expect(postRes.body.error.code).toBe('UNAUTHORIZED')

      const delRes = await request(app)
        .delete('/api/v1/push/subscribe')
        .send({ endpoint: 'https://push.example.com/sub/1' })
      expect(delRes.status).toBe(401)
    })

    test('validates subscription payload with Zod', async () => {
      const { cookie } = await registerAndLogin()

      const res = await request(app)
        .post('/api/v1/push/subscribe')
        .set('Cookie', cookie)
        .send({ endpoint: 'not-a-url', keys: { p256dh: '', auth: '' } })

      expect(res.status).toBe(400)
      expect(res.body.error.code).toBe('VALIDATION_ERROR')
    })

    test('upserts subscription and scopes deletion to authenticated user', async () => {
      const alice = await registerAndLogin({ username: 'alice_push', email: 'alice_push@example.com' })
      const bob = await registerAndLogin({ username: 'bob_push', email: 'bob_push@example.com' })

      const subPayload = {
        endpoint: 'https://push.example.com/sub/alice-1',
        keys: { p256dh: 'p256dh-alice', auth: 'auth-alice' },
        userAgent: 'TestBrowser/1.0'
      }

      const createRes = await request(app)
        .post('/api/v1/push/subscribe')
        .set('Cookie', alice.cookie)
        .send(subPayload)
      expect(createRes.status).toBe(200)
      expect(createRes.body.data.endpoint).toBe(subPayload.endpoint)

      // Bob cannot delete Alice's subscription
      const bobDelRes = await request(app)
        .delete('/api/v1/push/subscribe')
        .set('Cookie', bob.cookie)
        .send({ endpoint: subPayload.endpoint })
      expect(bobDelRes.status).toBe(404)

      const stillExists = await PushSubscription.findOne({ endpoint: subPayload.endpoint })
      expect(stillExists).not.toBeNull()

      // Alice can delete her own subscription
      const aliceDelRes = await request(app)
        .delete('/api/v1/push/subscribe')
        .set('Cookie', alice.cookie)
        .send({ endpoint: subPayload.endpoint })
      expect(aliceDelRes.status).toBe(204)

      const deleted = await PushSubscription.findOne({ endpoint: subPayload.endpoint })
      expect(deleted).toBeNull()
    })
  })

  describe('User reminderSettings profile update', () => {
    test('updates reminderSettings via PATCH /api/v1/user/profile and validates HH:mm', async () => {
      const { cookie } = await registerAndLogin()

      const badRes = await request(app)
        .patch('/api/v1/user/profile')
        .set('Cookie', cookie)
        .send({
          reminderSettings: {
            pausedAll: false,
            quietHours: { enabled: true, start: '99:00', end: '07:00' }
          }
        })
      expect(badRes.status).toBe(400)
      expect(badRes.body.error.code).toBe('VALIDATION_ERROR')

      const okRes = await request(app)
        .patch('/api/v1/user/profile')
        .set('Cookie', cookie)
        .send({
          reminderSettings: {
            pausedAll: true,
            quietHours: { enabled: true, start: '22:00', end: '07:00' }
          }
        })
      expect(okRes.status).toBe(200)
      expect(okRes.body.userData.reminderSettings).toEqual({
        pausedAll: true,
        gentlePushEnabled: true,
        quietHours: { enabled: true, start: '22:00', end: '07:00' }
      })
    })
  })

  describe('POST /api/internal/reminders/run', () => {
    test('rejects missing or invalid CRON_SECRET including unequal lengths', async () => {
      const missingRes = await request(app).post('/api/internal/reminders/run')
      expect([401, 403]).toContain(missingRes.status)
      expect(missingRes.body.error).toBeDefined()

      const shortRes = await request(app)
        .post('/api/internal/reminders/run')
        .set('x-cron-secret', 'short')
      expect([401, 403]).toContain(shortRes.status)

      const wrongSameLenRes = await request(app)
        .post('/api/internal/reminders/run')
        .set('x-cron-secret', 'x'.repeat(process.env.CRON_SECRET.length))
      expect([401, 403]).toContain(wrongSameLenRes.status)
    })

    test('dispatches due reminders, skips done/skipped habits, dedupes repeat runs, and deletes 404/410 subscriptions', async () => {
      const sendSpy = jest.spyOn(pushService, 'sendNotification')
      sendSpy.mockImplementation(async (sub) => {
        if (sub.endpoint.endsWith('/gone')) {
          const err = new Error('Gone')
          err.statusCode = 410
          throw err
        }
        return { statusCode: 201 }
      })

      const alice = await registerAndLogin({
        username: 'alice_disp',
        email: 'alice_disp@example.com',
        timezone: 'America/New_York'
      })

      await request(app)
        .post('/api/v1/push/subscribe')
        .set('Cookie', alice.cookie)
        .send({
          endpoint: 'https://push.example.com/sub/valid',
          keys: { p256dh: 'k1', auth: 'a1' }
        })

      await request(app)
        .post('/api/v1/push/subscribe')
        .set('Cookie', alice.cookie)
        .send({
          endpoint: 'https://push.example.com/sub/gone',
          keys: { p256dh: 'k2', auth: 'a2' }
        })

      const now = new Date()
      const timeNow = currentHhMmInZone(now, 'America/New_York')
      const todayKey = toDateKey(now, 'America/New_York')

      const dueHabit = await Habit.create({
        userId: alice.userId,
        name: 'Read 10 pages',
        frequency: 'daily',
        schedule: { type: 'daily' },
        minVersion: 'Read 1 page',
        reminder: { enabled: true, time: timeNow }
      })

      const doneHabit = await Habit.create({
        userId: alice.userId,
        name: 'Already done',
        frequency: 'daily',
        schedule: { type: 'daily' },
        reminder: { enabled: true, time: timeNow }
      })
      await Completion.create({
        userId: alice.userId,
        habitId: doneHabit._id,
        dateKey: todayKey,
        status: 'done'
      })

      const skippedHabit = await Habit.create({
        userId: alice.userId,
        name: 'Skipped today',
        frequency: 'daily',
        schedule: { type: 'daily' },
        reminder: { enabled: true, time: timeNow }
      })
      await Completion.create({
        userId: alice.userId,
        habitId: skippedHabit._id,
        dateKey: todayKey,
        status: 'skipped'
      })

      const run1 = await request(app)
        .post('/api/internal/reminders/run')
        .set('x-cron-secret', process.env.CRON_SECRET)

      expect(run1.status).toBe(200)
      expect(run1.body.sent).toBe(1)
      expect(run1.body.removedSubscriptions).toBe(1)

      // Both subscriptions attempted for the 1 due habit
      expect(sendSpy).toHaveBeenCalledTimes(2)
      const sentPayload = JSON.parse(sendSpy.mock.calls[0][1])
      expect(sentPayload).toMatchObject({
        habitId: String(dueHabit._id),
        habitName: 'Read 10 pages',
        minVersion: 'Read 1 page',
        timeZone: 'America/New_York',
        dateKey: todayKey
      })

      // Dead 410 subscription was removed, valid subscription kept
      expect(await PushSubscription.findOne({ endpoint: 'https://push.example.com/sub/gone' })).toBeNull()
      expect(await PushSubscription.findOne({ endpoint: 'https://push.example.com/sub/valid' })).not.toBeNull()

      // Habit lastSentDateKey updated
      const updatedDue = await Habit.findById(dueHabit._id).lean()
      expect(updatedDue.reminder.lastSentDateKey).toBe(todayKey)
      expect(updatedDue.reminder.lastSentAt).toBeTruthy()

      // Second run on the same day should dedupe
      sendSpy.mockClear()
      const run2 = await request(app)
        .post('/api/internal/reminders/run')
        .set('x-cron-secret', process.env.CRON_SECRET)

      expect(run2.status).toBe(200)
      expect(run2.body.sent).toBe(0)
      expect(sendSpy).not.toHaveBeenCalled()
    })
  })
})
