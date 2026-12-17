process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-jwt-secret'
process.env.CLIENT_URL = 'http://localhost:5173'

const request = require('supertest')
const app = require('../server')
const Completion = require('../models/Completion')
const { toDateKey, addDaysToDateKey } = require('../domain/dates')
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./setup')

async function registerAndLogin(username, email, timezone = 'UTC') {
  const agent = request.agent(app)
  const regRes = await agent.post('/api/v1/auth/register').send({
    username,
    email,
    password: 'Password123!',
    timezone
  })
  await agent.post('/api/v1/auth/login').send({
    email,
    password: 'Password123!'
  })
  return { agent, userId: regRes.body.userId }
}

describe('Stats API v1 (/api/v1/stats)', () => {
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

  test('GET /api/v1/stats/overview requires authentication (401)', async () => {
    const res = await request(app).get('/api/v1/stats/overview')
    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('UNAUTHORIZED')
  })

  test('GET /api/v1/stats/overview validates range (1|7|30|90) and dateKey with Zod', async () => {
    const { agent } = await registerAndLogin('statval', 'statval@example.com')

    for (const invalidRange of ['14', '0', 'abc', '365']) {
      const bad = await agent.get(`/api/v1/stats/overview?range=${invalidRange}`)
      expect(bad.status).toBe(400)
      expect(bad.body.error.code).toBe('VALIDATION_ERROR')
    }

    const badDate = await agent.get('/api/v1/stats/overview?range=1&dateKey=2026-02-30')
    expect(badDate.status).toBe(400)
    expect(badDate.body.error.code).toBe('VALIDATION_ERROR')

    const rangeOneRes = await agent.get('/api/v1/stats/overview?range=1&dateKey=2026-12-17')
    expect(rangeOneRes.status).toBe(200)
    expect(rangeOneRes.body.range).toBe(1)
    expect(rangeOneRes.body.startDate).toBe('2026-12-17')
    expect(rangeOneRes.body.endDate).toBe('2026-12-17')

    const defaultRes = await agent.get('/api/v1/stats/overview')
    expect(defaultRes.status).toBe(200)
    expect(defaultRes.body.range).toBe(30)
  })

  test('GET /api/v1/stats/overview returns user-scoped stats in user timezone and excludes archived habits', async () => {
    const { agent: aliceAgent, userId: aliceUserId } = await registerAndLogin('alice', 'alice@example.com', 'America/New_York')
    const { agent: bobAgent } = await registerAndLogin('bob', 'bob@example.com', 'UTC')

    const todayNy = toDateKey(new Date(), 'America/New_York')
    const yesterdayNy = addDaysToDateKey(todayNy, -1)

    const h1Res = await aliceAgent.post('/api/v1/habits').send({
      name: 'Drink Water',
      schedule: { type: 'daily' },
      minVersion: '1 glass',
      startDate: yesterdayNy
    })
    const h1Id = h1Res.body.data._id

    const archivedRes = await aliceAgent.post('/api/v1/habits').send({
      name: 'Old Habit',
      schedule: { type: 'daily' },
      startDate: yesterdayNy
    })
    await aliceAgent.put(`/api/v1/habits/${archivedRes.body.data._id}`).send({
      archived: true
    })

    // Bob's habit should never appear in Alice's overview
    await bobAgent.post('/api/v1/habits').send({
      name: 'Bob Secret Habit',
      schedule: { type: 'daily' }
    })

    // Alice completes today and has a skipped completion yesterday
    await aliceAgent.put(`/api/v1/habits/${h1Id}/completions/${todayNy}`).send({ status: 'done' })
    await Completion.create({
      userId: aliceUserId,
      habitId: h1Id,
      dateKey: yesterdayNy,
      status: 'skipped'
    })

    const overviewRes = await aliceAgent.get('/api/v1/stats/overview?range=7')
    expect(overviewRes.status).toBe(200)
    expect(overviewRes.body).toMatchObject({
      range: 7,
      timeZone: 'America/New_York',
      overallRate: 100,
      totalCompleted: 1,
      totalScheduled: 1,
      pieBreakdown: {
        completed: 1,
        skipped: 1,
        remaining: 0,
        total: 2
      },
      streakSummary: {
        todayCompleted: 1,
        todayScheduled: 1,
        currentBestStreak: 1,
        allTimeBestStreak: 1
      }
    })
    expect(overviewRes.body.dailySeries).toHaveLength(7)
    expect(overviewRes.body.weeklyRings).toHaveLength(7)
    expect(overviewRes.body.bestWeekday).toBeTruthy()
    expect(overviewRes.body.weekdays).toHaveLength(7)
    expect(overviewRes.body.habits).toHaveLength(1)
    expect(overviewRes.body.habits[0]).toMatchObject({
      habitId: h1Id,
      name: 'Drink Water',
      minVersion: '1 glass',
      adherenceRate: 100,
      completedCount: 1,
      scheduledCount: 1,
      skippedCount: 1
    })
  })

  test('Habit minVersion is optional, trimmed, max 120 chars, and returned on create/update/get', async () => {
    const { agent } = await registerAndLogin('minver', 'minver@example.com')

    const tooLong = await agent.post('/api/v1/habits').send({
      name: 'Meditate',
      schedule: { type: 'daily' },
      minVersion: 'a'.repeat(121)
    })
    expect(tooLong.status).toBe(400)
    expect(tooLong.body.error.code).toBe('VALIDATION_ERROR')

    const created = await agent.post('/api/v1/habits').send({
      name: 'Meditate',
      schedule: { type: 'daily' },
      minVersion: '  2 deep breaths  '
    })
    expect(created.status).toBe(201)
    expect(created.body.data.minVersion).toBe('2 deep breaths')

    const habitId = created.body.data._id
    const updated = await agent.put(`/api/v1/habits/${habitId}`).send({
      minVersion: '1 minute quiet sitting'
    })
    expect(updated.status).toBe(200)
    expect(updated.body.data.minVersion).toBe('1 minute quiet sitting')

    const list = await agent.get('/api/v1/habits')
    expect(list.status).toBe(200)
    expect(list.body.data[0].minVersion).toBe('1 minute quiet sitting')
  })
})
