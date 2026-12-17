process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-jwt-secret'
process.env.CLIENT_URL = 'http://localhost:5173'

const request = require('supertest')
const app = require('../server')
const Habit = require('../models/Habit')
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

describe('Completions & Stats API v1 (/api/v1/habits/:id/completions & /api/v1/stats/overview)', () => {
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

  test('PUT /api/v1/habits/:id/completions/:dateKey is idempotent and updates status/note', async () => {
    const { agent } = await registerAndLogin('comp1', 'comp1@example.com', 'UTC')
    const habitRes = await agent.post('/api/v1/habits').send({
      name: 'Write',
      schedule: { type: 'daily' }
    })
    const habitId = habitRes.body.data._id
    const today = toDateKey(new Date(), 'UTC')

    const first = await agent
      .put(`/api/v1/habits/${habitId}/completions/${today}`)
      .send({ status: 'done', note: '500 words' })
    expect(first.status).toBe(200)
    expect(first.body.data.status).toBe('done')
    expect(first.body.data.note).toBe('500 words')
    expect(first.body.data.dateKey).toBe(today)

    const duplicate = await agent
      .put(`/api/v1/habits/${habitId}/completions/${today}`)
      .send({ status: 'done', note: '500 words' })
    expect(duplicate.status).toBe(200)
    expect(await Completion.countDocuments({ habitId, dateKey: today })).toBe(1)

    const updated = await agent
      .put(`/api/v1/habits/${habitId}/completions/${today}`)
      .send({ status: 'skipped', note: 'Rest day' })
    expect(updated.status).toBe(200)
    expect(updated.body.data.status).toBe('skipped')
    expect(updated.body.data.note).toBe('Rest day')
    expect(await Completion.countDocuments({ habitId, dateKey: today })).toBe(1)

    const clearedNote = await agent
      .put(`/api/v1/habits/${habitId}/completions/${today}`)
      .send({ status: 'done' })
    expect(clearedNote.status).toBe(200)
    expect(clearedNote.body.data.status).toBe('done')
    expect(clearedNote.body.data.note).toBeUndefined()
    expect(await Completion.countDocuments({ habitId, dateKey: today })).toBe(1)
  })

  test('PUT enforces strict today-only window (maxDays=0) in user.timezone (today passes; yesterday and tomorrow return 400)', async () => {
    // 2026-04-08T22:00:00Z is 2026-04-09 01:00 in Europe/Istanbul (UTC+3), still 2026-04-08 in UTC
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

    const { agent } = await registerAndLogin('tzwin', 'tzwin@example.com', 'Europe/Istanbul')
    const habitRes = await agent.post('/api/v1/habits').send({
      name: 'Hydrate',
      schedule: { type: 'daily' }
    })
    const habitId = habitRes.body.data._id

    // In Europe/Istanbul, today is 2026-04-09
    const todayPass = await agent
      .put(`/api/v1/habits/${habitId}/completions/2026-04-09`)
      .send({ status: 'done' })
    expect(todayPass.status).toBe(200)

    // today - 1 = 2026-04-08 (yesterday) fails with 400 DATE_OUT_OF_WINDOW
    const yesterdayFail = await agent
      .put(`/api/v1/habits/${habitId}/completions/2026-04-08`)
      .send({ status: 'done' })
    expect(yesterdayFail.status).toBe(400)
    expect(yesterdayFail.body.error.code).toBe('DATE_OUT_OF_WINDOW')

    // today - 7 = 2026-04-02 fails with 400 DATE_OUT_OF_WINDOW
    const sevenDaysAgoFail = await agent
      .put(`/api/v1/habits/${habitId}/completions/2026-04-02`)
      .send({ status: 'done' })
    expect(sevenDaysAgoFail.status).toBe(400)
    expect(sevenDaysAgoFail.body.error.code).toBe('DATE_OUT_OF_WINDOW')

    // today + 1 = 2026-04-10 fails with 400
    const futureFail = await agent
      .put(`/api/v1/habits/${habitId}/completions/2026-04-10`)
      .send({ status: 'done' })
    expect(futureFail.status).toBe(400)
    expect(futureFail.body.error.code).toBe('DATE_OUT_OF_WINDOW')

    // Invalid calendar date fails Zod validation with 400
    const badCalendar = await agent
      .put(`/api/v1/habits/${habitId}/completions/2026-02-30`)
      .send({ status: 'done' })
    expect(badCalendar.status).toBe(400)
    expect(badCalendar.body.error.code).toBe('VALIDATION_ERROR')
  })

  test('PUT rejects skipped on timesPerWeek and timesPerMonth schedules with 400', async () => {
    const { agent } = await registerAndLogin('noskip', 'noskip@example.com', 'UTC')
    const today = toDateKey(new Date(), 'UTC')

    const weekly = await agent.post('/api/v1/habits').send({
      name: 'Run',
      schedule: { type: 'timesPerWeek', target: 3 }
    })
    const monthly = await agent.post('/api/v1/habits').send({
      name: 'Deep clean',
      schedule: { type: 'timesPerMonth', target: 2 }
    })

    const skipWeekly = await agent
      .put(`/api/v1/habits/${weekly.body.data._id}/completions/${today}`)
      .send({ status: 'skipped' })
    expect(skipWeekly.status).toBe(400)
    expect(skipWeekly.body.error.code).toBe('SKIP_NOT_SUPPORTED')

    const skipMonthly = await agent
      .put(`/api/v1/habits/${monthly.body.data._id}/completions/${today}`)
      .send({ status: 'skipped' })
    expect(skipMonthly.status).toBe(400)
    expect(skipMonthly.body.error.code).toBe('SKIP_NOT_SUPPORTED')
  })

  test('PUT/DELETE/GET completions isolate users with 404', async () => {
    const { agent: userA } = await registerAndLogin('owner_c', 'owner_c@example.com', 'UTC')
    const { agent: userB } = await registerAndLogin('other_c', 'other_c@example.com', 'UTC')

    const habitRes = await userA.post('/api/v1/habits').send({
      name: 'Private',
      schedule: { type: 'daily' }
    })
    const habitId = habitRes.body.data._id
    const today = toDateKey(new Date(), 'UTC')

    await userA.put(`/api/v1/habits/${habitId}/completions/${today}`).send({ status: 'done' })

    const otherPut = await userB
      .put(`/api/v1/habits/${habitId}/completions/${today}`)
      .send({ status: 'done' })
    expect(otherPut.status).toBe(404)
    expect(otherPut.body.error.code).toBe('NOT_FOUND')

    const otherDel = await userB.delete(`/api/v1/habits/${habitId}/completions/${today}`)
    expect(otherDel.status).toBe(404)
    expect(otherDel.body.error.code).toBe('NOT_FOUND')

    const otherGet = await userB.get(`/api/v1/habits/${habitId}/completions?from=${today}&to=${today}`)
    expect(otherGet.status).toBe(404)
    expect(otherGet.body.error.code).toBe('NOT_FOUND')

    expect(await Completion.countDocuments({ habitId })).toBe(1)
  })

  test('DELETE /api/v1/habits/:id/completions/:dateKey is idempotent', async () => {
    const { agent } = await registerAndLogin('delcomp', 'delcomp@example.com', 'UTC')
    const habitRes = await agent.post('/api/v1/habits').send({
      name: 'Stretch',
      schedule: { type: 'daily' }
    })
    const habitId = habitRes.body.data._id
    const today = toDateKey(new Date(), 'UTC')

    await agent.put(`/api/v1/habits/${habitId}/completions/${today}`).send({ status: 'done' })
    expect(await Completion.countDocuments({ habitId, dateKey: today })).toBe(1)

    const del1 = await agent.delete(`/api/v1/habits/${habitId}/completions/${today}`)
    expect([200, 204]).toContain(del1.status)
    expect(await Completion.countDocuments({ habitId, dateKey: today })).toBe(0)

    const del2 = await agent.delete(`/api/v1/habits/${habitId}/completions/${today}`)
    expect([200, 204]).toContain(del2.status)
    expect(await Completion.countDocuments({ habitId, dateKey: today })).toBe(0)

    const yesterday = addDaysToDateKey(today, -1)
    const delYesterday = await agent.delete(`/api/v1/habits/${habitId}/completions/${yesterday}`)
    expect(delYesterday.status).toBe(400)
    expect(delYesterday.body.error.code).toBe('DATE_OUT_OF_WINDOW')

    const tomorrow = addDaysToDateKey(today, 1)
    const delTomorrow = await agent.delete(`/api/v1/habits/${habitId}/completions/${tomorrow}`)
    expect(delTomorrow.status).toBe(400)
    expect(delTomorrow.body.error.code).toBe('DATE_OUT_OF_WINDOW')
  })

  test('GET /api/v1/completions?from&to validates range, isolates users, and returns sorted batch with zero DB writes', async () => {
    const unauth = await request(app).get('/api/v1/completions?from=2026-04-01&to=2026-04-07')
    expect(unauth.status).toBe(401)
    expect(unauth.body.error.code).toBe('UNAUTHORIZED')

    const { agent: userA, userId: userAId } = await registerAndLogin('batcha', 'batcha@example.com', 'Asia/Riyadh')
    const { agent: userB, userId: userBId } = await registerAndLogin('batchb', 'batchb@example.com', 'UTC')

    const hA1 = (await userA.post('/api/v1/habits').send({ name: 'Read', schedule: { type: 'daily' } })).body.data._id
    const hA2 = (await userA.post('/api/v1/habits').send({ name: 'Walk', schedule: { type: 'daily' } })).body.data._id
    const hB1 = (await userB.post('/api/v1/habits').send({ name: 'Secret', schedule: { type: 'daily' } })).body.data._id

    await Completion.insertMany([
      { userId: userAId, habitId: hA2, dateKey: '2026-04-07', status: 'done', note: 'Evening' },
      { userId: userAId, habitId: hA1, dateKey: '2026-04-02', status: 'skipped' },
      { userId: userAId, habitId: hA1, dateKey: '2026-03-20', status: 'done' },
      { userId: userBId, habitId: hB1, dateKey: '2026-04-05', status: 'done' }
    ])

    const saveSpy = jest.spyOn(Habit.prototype, 'save')
    const res = await userA.get('/api/v1/completions?from=2026-04-01&to=2026-04-07')
    expect(res.status).toBe(200)
    expect(saveSpy).not.toHaveBeenCalled()
    expect(res.body).toMatchObject({
      from: '2026-04-01',
      to: '2026-04-07',
      timeZone: 'Asia/Riyadh'
    })
    expect(res.body.data).toHaveLength(2)
    expect(res.body.data.map((d) => d.dateKey)).toEqual(['2026-04-02', '2026-04-07'])
    expect(res.body.data[1]).toMatchObject({
      habitId: hA2,
      dateKey: '2026-04-07',
      status: 'done',
      note: 'Evening'
    })

    // Exact 93-day window succeeds; 94-day window fails
    const ok93 = await userA.get('/api/v1/completions?from=2026-01-01&to=2026-04-03')
    expect(ok93.status).toBe(200)

    const tooWide = await userA.get('/api/v1/completions?from=2026-01-01&to=2026-04-04')
    expect(tooWide.status).toBe(400)
    expect(tooWide.body.error.code).toBe('VALIDATION_ERROR')

    const missingParams = await userA.get('/api/v1/completions?from=2026-04-01')
    expect(missingParams.status).toBe(400)
    expect(missingParams.body.error.code).toBe('VALIDATION_ERROR')

    const inverted = await userA.get('/api/v1/completions?from=2026-04-10&to=2026-04-01')
    expect(inverted.status).toBe(400)
    expect(inverted.body.error.code).toBe('VALIDATION_ERROR')

    const invalidCalendarFrom = await userA.get('/api/v1/completions?from=2026-02-30&to=2026-03-01')
    expect(invalidCalendarFrom.status).toBe(400)
    expect(invalidCalendarFrom.body.error.code).toBe('VALIDATION_ERROR')

    const malformedFrom = await userA.get('/api/v1/completions?from=bad&to=2026-03-01')
    expect(malformedFrom.status).toBe(400)
    expect(malformedFrom.body.error.code).toBe('VALIDATION_ERROR')
  })

  test('GET /api/v1/habits/:id/completions?from&to returns range in order with zero DB writes', async () => {
    const { agent, userId } = await registerAndLogin('rangeuser', 'range@example.com', 'UTC')
    const habitRes = await agent.post('/api/v1/habits').send({
      name: 'Read',
      schedule: { type: 'daily' }
    })
    const habitId = habitRes.body.data._id
    const today = toDateKey(new Date(), 'UTC')
    const d1 = addDaysToDateKey(today, -15)
    const d2 = addDaysToDateKey(today, -10)
    const d3 = addDaysToDateKey(today, -5)

    await Completion.insertMany([
      { userId, habitId, dateKey: d3, status: 'done' },
      { userId, habitId, dateKey: d1, status: 'done' },
      { userId, habitId, dateKey: d2, status: 'skipped', note: 'Busy' }
    ])

    const saveSpy = jest.spyOn(Habit.prototype, 'save')
    const res = await agent.get(`/api/v1/habits/${habitId}/completions?from=${d2}&to=${today}`)
    expect(res.status).toBe(200)
    expect(saveSpy).not.toHaveBeenCalled()
    expect(res.body.data.map((c) => c.dateKey)).toEqual([d2, d3])
    expect(res.body.data[0].status).toBe('skipped')

    const badRange = await agent.get(`/api/v1/habits/${habitId}/completions?from=${d3}&to=${d1}`)
    expect(badRange.status).toBe(400)
    expect(badRange.body.error.code).toBe('VALIDATION_ERROR')
  })

  test('GET /api/v1/stats/overview?range=30 returns 200 overview payload', async () => {
    const unauth = await request(app).get('/api/v1/stats/overview?range=30')
    expect(unauth.status).toBe(401)
    expect(unauth.body.error.code).toBe('UNAUTHORIZED')

    const { agent } = await registerAndLogin('statsu', 'statsu@example.com', 'UTC')

    const res = await agent.get('/api/v1/stats/overview?range=30')
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      range: 30,
      overallRate: 0,
      habits: []
    })

    const defaultRes = await agent.get('/api/v1/stats/overview')
    expect(defaultRes.status).toBe(200)
    expect(defaultRes.body).toMatchObject({
      range: 30,
      overallRate: 0,
      habits: []
    })

    const sevenDayRes = await agent.get('/api/v1/stats/overview?range=7')
    expect(sevenDayRes.status).toBe(200)
    expect(sevenDayRes.body).toMatchObject({
      range: 7,
      overallRate: 0,
      habits: []
    })

    const badRange = await agent.get('/api/v1/stats/overview?range=invalid')
    expect(badRange.status).toBe(400)
    expect(badRange.body.error.code).toBe('VALIDATION_ERROR')
  })
})
