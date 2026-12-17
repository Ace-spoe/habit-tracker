process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-jwt-secret'
process.env.CLIENT_URL = 'http://localhost:5173'

const request = require('supertest')
const app = require('../server')
const Habit = require('../models/Habit')
const Completion = require('../models/Completion')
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

describe('Me Activity API v1 (/api/v1/me/activity)', () => {
  beforeAll(async () => {
    await connectTestDB()
    await Completion.init()
  })

  afterEach(async () => {
    jest.restoreAllMocks()
    jest.useRealTimers()
    await clearTestDB()
  })

  afterAll(async () => {
    await disconnectTestDB()
  })

  test('GET /api/v1/me/activity requires authentication (401)', async () => {
    const res = await request(app).get('/api/v1/me/activity')
    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('UNAUTHORIZED')
  })

  test('GET /api/v1/me/activity returns today reminders, comeback notifications, and latest 20 activities with zero DB writes', async () => {
    // 2026-04-08T22:00:00Z is 2026-04-09 01:00 in Europe/Istanbul (Thursday, ISO weekday 4)
    jest.useFakeTimers({
      now: new Date('2026-04-08T22:00:00.000Z'),
      doNotFake: [
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'setImmediate',
        'clearImmediate',
        'nextTick',
        'hrtime',
        'performance',
        'queueMicrotask'
      ]
    })

    const { agent, userId } = await registerAndLogin('actuser', 'actuser@example.com', 'Europe/Istanbul')
    const { agent: otherAgent, userId: otherUserId } = await registerAndLogin('otheract', 'otheract@example.com', 'UTC')

    const remTodayRes = await agent.post('/api/v1/habits').send({
      name: 'Read 15 Pages',
      schedule: { type: 'daily' },
      startDate: '2026-04-09',
      reminder: { enabled: true, time: '21:30', weekdays: [4] }
    })
    const remTodayId = remTodayRes.body.data._id

    // Reminder for Friday (5) only -> should NOT appear on Thursday (4)
    await agent.post('/api/v1/habits').send({
      name: 'Friday Review',
      schedule: { type: 'daily' },
      startDate: '2026-04-09',
      reminder: { enabled: true, time: '18:00', weekdays: [5] }
    })

    // Comeback-eligible habit: started 2026-04-05, missed Apr 5, 6, 7, 8 (4 days >= 3)
    const comebackRes = await agent.post('/api/v1/habits').send({
      name: 'Morning Run',
      schedule: { type: 'daily' },
      startDate: '2026-04-05'
    })
    const comebackId = comebackRes.body.data._id

    // Archived habit with reminder -> excluded from notifications
    const archivedRes = await agent.post('/api/v1/habits').send({
      name: 'Old Reminder',
      schedule: { type: 'daily' },
      startDate: '2026-04-09',
      reminder: { enabled: true, time: '08:00', weekdays: [4] }
    })
    await agent.put(`/api/v1/habits/${archivedRes.body.data._id}`).send({ archived: true })

    // Other user's habit & completion -> isolated
    const otherHabit = await otherAgent.post('/api/v1/habits').send({
      name: 'Other Habit',
      schedule: { type: 'daily' },
      reminder: { enabled: true, time: '07:00' }
    })
    await Completion.create({
      userId: otherUserId,
      habitId: otherHabit.body.data._id,
      dateKey: '2026-04-09',
      status: 'done'
    })

    // Insert 22 completions for user across different days (latest 20 returned)
    const docs = []
    for (let i = 0; i < 22; i += 1) {
      const dayNum = String(i + 1).padStart(2, '0')
      docs.push({
        userId,
        habitId: remTodayId,
        dateKey: `2026-03-${dayNum}`,
        status: i % 5 === 0 ? 'skipped' : 'done',
        note: i === 21 ? 'Newest log' : undefined,
        createdAt: new Date(Date.UTC(2026, 2, i + 1, 10, 0, 0))
      })
    }
    await Completion.insertMany(docs)

    const saveSpy = jest.spyOn(Habit.prototype, 'save')
    const updateOneSpy = jest.spyOn(Habit, 'updateOne')

    const res = await agent.get('/api/v1/me/activity')
    expect(res.status).toBe(200)
    expect(saveSpy).not.toHaveBeenCalled()
    expect(updateOneSpy).not.toHaveBeenCalled()

    expect(Array.isArray(res.body.notifications)).toBe(true)
    expect(res.body.notifications).toHaveLength(2)

    const remNote = res.body.notifications.find((n) => n.type === 'reminder')
    expect(remNote).toMatchObject({
      type: 'reminder',
      habitId: remTodayId,
      habitName: 'Read 15 Pages',
      time: '21:30'
    })
    expect(remNote.message).toBeTruthy()

    const cbNote = res.body.notifications.find((n) => n.type === 'comeback')
    expect(cbNote).toMatchObject({
      type: 'comeback',
      habitId: comebackId,
      habitName: 'Morning Run',
      time: null
    })
    expect(cbNote.message).toBeTruthy()

    expect(Array.isArray(res.body.activities)).toBe(true)
    expect(res.body.activities).toHaveLength(20)
    expect(res.body.activities[0]).toMatchObject({
      habitId: remTodayId,
      habitName: 'Read 15 Pages',
      dateKey: '2026-03-22',
      status: 'done',
      note: 'Newest log'
    })
    expect(res.body.activities[19].dateKey).toBe('2026-03-03')
  })
})
