process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-jwt-secret'
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.BREVO_API_KEY = 'test-brevo-key'
process.env.EMAIL_FROM = 'HabitFlow <noreply@habitflow.test>'

const request = require('supertest')
const crypto = require('node:crypto')
const app = require('../server')
const HabitUser = require('../models/User')
const Habit = require('../models/Habit')
const Completion = require('../models/Completion')
const cloudinary = require('../config/cloudinary')
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./setup')

describe('Account lifecycle API v1 (T-12)', () => {
  let originalFetch

  beforeAll(async () => {
    originalFetch = global.fetch
    await connectTestDB()
  })

  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ messageId: 'msg-123' }),
      text: async () => ''
    })
  })

  afterEach(async () => {
    jest.restoreAllMocks()
    global.fetch = originalFetch
    await clearTestDB()
  })

  afterAll(async () => {
    await disconnectTestDB()
  })

  async function registerAndLogin(overrides = {}) {
    const creds = {
      username: overrides.username || 'alice_t12',
      email: overrides.email || 'alice_t12@example.com',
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
      creds,
      userId: regRes.body.userId,
      cookie: loginRes.headers['set-cookie']
    }
  }

  test('POST /api/v1/auth/forgot-password returns 200 with identical generic message for existing and non-existing emails, storing hashed token + 1h expiry', async () => {
    await request(app).post('/api/v1/auth/register').send({
      username: 'reset_user',
      email: 'reset_user@example.com',
      password: 'Password123!'
    })

    const existingRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'reset_user@example.com' })

    const missingRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nobody@example.com' })

    expect(existingRes.status).toBe(200)
    expect(missingRes.status).toBe(200)
    expect(existingRes.body).toEqual(missingRes.body)
    expect(existingRes.body.success).toBe(true)
    expect(typeof existingRes.body.message).toBe('string')

    expect(global.fetch).toHaveBeenCalledTimes(1)
    const [url, fetchOpts] = global.fetch.mock.calls[0]
    expect(url).toBe('https://api.brevo.com/v3/smtp/email')
    expect(fetchOpts.method).toBe('POST')
    expect(fetchOpts.headers['api-key']).toBe('test-brevo-key')

    const payload = JSON.parse(fetchOpts.body)
    expect(payload.to[0].email).toBe('reset_user@example.com')

    const userDoc = await HabitUser.findOne({ email: 'reset_user@example.com' })
      .select('+resetPasswordTokenHash +resetPasswordExpiresAt')

    expect(userDoc.resetPasswordTokenHash).toMatch(/^[a-f0-9]{64}$/)
    expect(userDoc.resetPasswordExpiresAt).toBeInstanceOf(Date)

    const msUntilExpiry = userDoc.resetPasswordExpiresAt.getTime() - Date.now()
    expect(msUntilExpiry).toBeGreaterThan(55 * 60 * 1000)
    expect(msUntilExpiry).toBeLessThanOrEqual(60 * 60 * 1000 + 5000)

    const match = (payload.htmlContent || payload.textContent).match(/token=([a-f0-9]+)/)
    expect(match).not.toBeNull()
    const expectedHash = crypto.createHash('sha256').update(match[1]).digest('hex')
    expect(userDoc.resetPasswordTokenHash).toBe(expectedHash)
  })

  test('POST /api/v1/auth/reset-password succeeds once, updates password, rejects reuse and expired (>1h) tokens', async () => {
    await request(app).post('/api/v1/auth/register').send({
      username: 'reset_flow',
      email: 'reset_flow@example.com',
      password: 'OldPassword123!'
    })

    await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'reset_flow@example.com' })

    const [, fetchOpts] = global.fetch.mock.calls[0]
    const payload = JSON.parse(fetchOpts.body)
    const rawToken = (payload.htmlContent || payload.textContent).match(/token=([a-f0-9]+)/)[1]

    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: rawToken, password: 'NewPassword456!' })

    expect(resetRes.status).toBe(200)
    expect(resetRes.body.success).toBe(true)

    const reuseRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: rawToken, password: 'AnotherPassword789!' })

    expect(reuseRes.status).toBe(400)
    expect(reuseRes.body.error.code).toBeDefined()

    const oldLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'reset_flow@example.com',
      password: 'OldPassword123!'
    })
    expect(oldLogin.status).toBe(401)

    const newLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'reset_flow@example.com',
      password: 'NewPassword456!'
    })
    expect(newLogin.status).toBe(200)

    // Expired token (>1h)
    const expiredRaw = 'a'.repeat(64)
    const expiredHash = crypto.createHash('sha256').update(expiredRaw).digest('hex')
    await HabitUser.updateOne(
      { email: 'reset_flow@example.com' },
      {
        resetPasswordTokenHash: expiredHash,
        resetPasswordExpiresAt: new Date(Date.now() - 61 * 60 * 1000)
      }
    )

    const expiredRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: expiredRaw, password: 'ExpiredPassword123!' })

    expect(expiredRes.status).toBe(400)
    expect(expiredRes.body.error.code).toBeDefined()
  })

  test('GET /api/v1/me/export returns JSON and CSV with proper escaping', async () => {
    const { userId, cookie } = await registerAndLogin({
      username: 'export_user',
      email: 'export_user@example.com'
    })

    const habit = await Habit.create({
      userId,
      name: 'Read, "Focus" & Reflect',
      frequency: 'daily',
      schedule: { type: 'daily' },
      category: 'Mind',
      minVersion: '1 page'
    })

    await Completion.create({
      userId,
      habitId: habit._id,
      dateKey: '2026-04-01',
      status: 'done',
      note: 'Great session,\nread "chapter 1"'
    })

    const jsonRes = await request(app)
      .get('/api/v1/me/export?format=json')
      .set('Cookie', cookie)

    expect(jsonRes.status).toBe(200)
    expect(jsonRes.headers['content-type']).toMatch(/application\/json/)
    const parsed = JSON.parse(jsonRes.text)
    expect(parsed.user.email).toBe('export_user@example.com')
    expect(parsed.user.password).toBeUndefined()
    expect(parsed.habits).toHaveLength(1)
    expect(parsed.habits[0].name).toBe('Read, "Focus" & Reflect')
    expect(parsed.completions).toHaveLength(1)
    expect(parsed.completions[0].note).toBe('Great session,\nread "chapter 1"')

    const csvRes = await request(app)
      .get('/api/v1/me/export?format=csv')
      .set('Cookie', cookie)

    expect(csvRes.status).toBe(200)
    expect(csvRes.headers['content-type']).toMatch(/text\/csv/)
    expect(csvRes.text).toContain('"Read, ""Focus"" & Reflect"')
    expect(csvRes.text).toContain('"Great session,\nread ""chapter 1"""')
  })

  test('DELETE /api/v1/me deletes completions, habits, Cloudinary avatar, user document, and clears cookie', async () => {
    const destroySpy = jest
      .spyOn(cloudinary.uploader, 'destroy')
      .mockResolvedValue({ result: 'ok' })

    const { userId, cookie } = await registerAndLogin({
      username: 'delete_user',
      email: 'delete_user@example.com'
    })

    await HabitUser.updateOne(
      { _id: userId },
      {
        profilePicture: {
          url: 'https://res.cloudinary.com/demo/image/upload/habit-tracker/profiles/avatar123.png',
          public_id: 'habit-tracker/profiles/avatar123'
        }
      }
    )

    const habit = await Habit.create({
      userId,
      name: 'Morning Run',
      frequency: 'daily',
      schedule: { type: 'daily' }
    })

    await Completion.create({
      userId,
      habitId: habit._id,
      dateKey: '2026-04-02',
      status: 'done'
    })

    const delRes = await request(app)
      .delete('/api/v1/me')
      .set('Cookie', cookie)

    expect(delRes.status).toBe(200)
    expect(delRes.body.success).toBe(true)
    expect(destroySpy).toHaveBeenCalledWith('habit-tracker/profiles/avatar123')

    const setCookieHeader = delRes.headers['set-cookie']?.join(';') || ''
    expect(setCookieHeader).toMatch(/token=;/)

    expect(await HabitUser.findById(userId)).toBeNull()
    expect(await Habit.countDocuments({ userId })).toBe(0)
    expect(await Completion.countDocuments({ userId })).toBe(0)
  })
})
