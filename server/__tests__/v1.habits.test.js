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

describe('Habits API v1 (/api/v1/habits)', () => {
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

  test('GET /api/v1/habits requires authentication (401)', async () => {
    const res = await request(app).get('/api/v1/habits')
    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('UNAUTHORIZED')
  })

  test('POST /api/v1/habits creates habit with schedule, optional fields, and default startDate in user.timezone', async () => {
    const { agent } = await registerAndLogin('tzcreate', 'tzcreate@example.com', 'Pacific/Honolulu')
    const expectedToday = toDateKey(new Date(), 'Pacific/Honolulu')

    const bad = await agent.post('/api/v1/habits').send({
      name: 'Read',
      schedule: { type: 'weekdays', days: [] }
    })
    expect(bad.status).toBe(400)
    expect(bad.body.error.code).toBe('VALIDATION_ERROR')

    const invalidDate = await agent.post('/api/v1/habits').send({
      name: 'Read',
      schedule: { type: 'daily' },
      startDate: '2026-02-30'
    })
    expect(invalidDate.status).toBe(400)
    expect(invalidDate.body.error.code).toBe('VALIDATION_ERROR')

    const created = await agent.post('/api/v1/habits').send({
      name: 'Read 10 pages',
      schedule: { type: 'timesPerWeek', target: 4 },
      category: 'Learning',
      color: '#4F46E5',
      minVersion: 'Read 1 page'
    })

    expect(created.status).toBe(201)
    expect(created.body.data.name).toBe('Read 10 pages')
    expect(created.body.data.schedule).toEqual({ type: 'timesPerWeek', target: 4 })
    expect(created.body.data.category).toBe('Learning')
    expect(created.body.data.color).toBe('#4F46E5')
    expect(created.body.data.minVersion).toBe('Read 1 page')
    expect(created.body.data.startDate).toBe(expectedToday)
    expect(created.body.data.currentStreak).toBe(0)
    expect(created.body.data.bestStreak).toBe(0)
    expect(created.body.data.doneToday).toBe(false)
    expect(created.body.data.periodProgress).toEqual({ completed: 0, target: 4 })
  })

  test('GET /api/v1/habits computes streaks via computeStreaks + user.timezone with zero DB writes', async () => {
    // 2026-04-08T22:00:00Z is 2026-04-09 01:00 in Europe/Istanbul (Thursday)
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

    const { agent, userId } = await registerAndLogin('streakuser', 'streak@example.com', 'Europe/Istanbul')

    const dailyRes = await agent.post('/api/v1/habits').send({
      name: 'Meditate',
      schedule: { type: 'daily' }
    })
    const dailyId = dailyRes.body.data._id

    const weeklyRes = await agent.post('/api/v1/habits').send({
      name: 'Gym',
      schedule: { type: 'timesPerWeek', target: 3 }
    })
    const weeklyId = weeklyRes.body.data._id

    // Today in Europe/Istanbul is 2026-04-09 (Thu).
    // Daily: 2026-04-07 done, 2026-04-08 skipped, 2026-04-09 done -> current 2, best 2, doneToday true
    await Completion.insertMany([
      { userId, habitId: dailyId, dateKey: '2026-04-07', status: 'done' },
      { userId, habitId: dailyId, dateKey: '2026-04-08', status: 'skipped' },
      { userId, habitId: dailyId, dateKey: '2026-04-09', status: 'done' },
      // Weekly: W15 (2026-04-06 Mon .. 2026-04-12 Sun) has 2/3 done
      { userId, habitId: weeklyId, dateKey: '2026-04-06', status: 'done' },
      { userId, habitId: weeklyId, dateKey: '2026-04-08', status: 'done' }
    ])

    const saveSpy = jest.spyOn(Habit.prototype, 'save')
    const updateOneSpy = jest.spyOn(Habit, 'updateOne')
    const findOneAndUpdateSpy = jest.spyOn(Habit, 'findOneAndUpdate')

    const beforeRaw = await Habit.findById(dailyId).lean()

    const listRes = await agent.get('/api/v1/habits')
    expect(listRes.status).toBe(200)
    expect(saveSpy).not.toHaveBeenCalled()
    expect(updateOneSpy).not.toHaveBeenCalled()
    expect(findOneAndUpdateSpy).not.toHaveBeenCalled()

    const afterRaw = await Habit.findById(dailyId).lean()
    expect(afterRaw.streak).toBe(beforeRaw.streak)
    expect(afterRaw.updatedAt).toEqual(beforeRaw.updatedAt)

    const dailyHabit = listRes.body.data.find((h) => h._id === dailyId)
    expect(dailyHabit.currentStreak).toBe(2)
    expect(dailyHabit.bestStreak).toBe(2)
    expect(dailyHabit.doneToday).toBe(true)
    expect(dailyHabit.skippedToday).toBe(false)
    expect(dailyHabit.dueToday).toBe(true)
    expect(dailyHabit.periodProgress).toBeNull()

    const weeklyHabit = listRes.body.data.find((h) => h._id === weeklyId)
    expect(weeklyHabit.currentStreak).toBe(0)
    expect(weeklyHabit.doneToday).toBe(false)
    expect(weeklyHabit.skippedToday).toBe(false)
    expect(weeklyHabit.dueToday).toBe(true)
    expect(weeklyHabit.periodProgress).toEqual({ completed: 2, target: 3 })
  })

  test('GET /api/v1/habits sorts in memory (including streak), paginates, filters by search/category/archived, and isolates users', async () => {
    const { agent: userA, userId: userAId } = await registerAndLogin('sorta', 'sorta@example.com', 'UTC')
    const { agent: userB } = await registerAndLogin('sortb', 'sortb@example.com', 'UTC')

    const today = toDateKey(new Date(), 'UTC')
    const yesterday = addDaysToDateKey(today, -1)
    const twoDaysAgo = addDaysToDateKey(today, -2)

    const h1 = (await userA.post('/api/v1/habits').send({
      name: 'C++ practice',
      schedule: { type: 'daily' },
      category: 'Coding'
    })).body.data
    const h2 = (await userA.post('/api/v1/habits').send({
      name: 'Alpha stretch',
      schedule: { type: 'daily' },
      category: 'Fitness'
    })).body.data
    const h3 = (await userA.post('/api/v1/habits').send({
      name: 'Beta read',
      schedule: { type: 'daily' },
      category: 'Coding'
    })).body.data
    const hArchived = (await userA.post('/api/v1/habits').send({
      name: 'Archived habit',
      schedule: { type: 'daily' },
      category: 'Coding'
    })).body.data

    await userA.put(`/api/v1/habits/${hArchived._id}`).send({ archived: true })
    await userB.post('/api/v1/habits').send({ name: 'User B habit', schedule: { type: 'daily' }, category: 'Coding' })

    // Give h1 streak 1, h2 streak 3, h3 streak 2 (DB Habit.streak remains 0 for all)
    await Completion.insertMany([
      { userId: userAId, habitId: h1._id, dateKey: today, status: 'done' },
      { userId: userAId, habitId: h2._id, dateKey: twoDaysAgo, status: 'done' },
      { userId: userAId, habitId: h2._id, dateKey: yesterday, status: 'done' },
      { userId: userAId, habitId: h2._id, dateKey: today, status: 'done' },
      { userId: userAId, habitId: h3._id, dateKey: yesterday, status: 'done' },
      { userId: userAId, habitId: h3._id, dateKey: today, status: 'done' }
    ])

    // Default archived=false excludes archived and User B's habit; sort=streak desc -> h2 (3), h3 (2), h1 (1)
    const streakSortRes = await userA.get('/api/v1/habits?sort=streak&limit=2&page=1')
    expect(streakSortRes.status).toBe(200)
    expect(streakSortRes.body.data.map((h) => h._id)).toEqual([h2._id, h3._id])
    expect(streakSortRes.body.pagination).toEqual({
      currentPage: 1,
      totalPages: 2,
      totalItems: 3,
      limit: 2
    })

    const page2Res = await userA.get('/api/v1/habits?sort=streak&limit=2&page=2')
    expect(page2Res.status).toBe(200)
    expect(page2Res.body.data.map((h) => h._id)).toEqual([h1._id])

    // Sort by name asc -> Alpha stretch, Beta read, C++ practice
    const nameSortRes = await userA.get('/api/v1/habits?sort=name&order=asc')
    expect(nameSortRes.status).toBe(200)
    expect(nameSortRes.body.data.map((h) => h.name)).toEqual([
      'Alpha stretch',
      'Beta read',
      'C++ practice'
    ])

    // Search with regex characters + category filter
    const searchRes = await userA.get('/api/v1/habits?search=C%2B%2B&category=Coding')
    expect(searchRes.status).toBe(200)
    expect(searchRes.body.data).toHaveLength(1)
    expect(searchRes.body.data[0]._id).toBe(h1._id)

    // Archived filters: true and all
    const archivedTrue = await userA.get('/api/v1/habits?archived=true')
    expect(archivedTrue.status).toBe(200)
    expect(archivedTrue.body.data.map((h) => h._id)).toEqual([hArchived._id])

    const archivedAll = await userA.get('/api/v1/habits?archived=all')
    expect(archivedAll.status).toBe(200)
    expect(archivedAll.body.data).toHaveLength(4)

    // Invalid sort rejected by Zod
    const badSort = await userA.get('/api/v1/habits?sort=hacked')
    expect(badSort.status).toBe(400)
    expect(badSort.body.error.code).toBe('VALIDATION_ERROR')
  })

  test('PUT /api/v1/habits/:id updates allowed fields for owner only (404 for another user)', async () => {
    const { agent: userA } = await registerAndLogin('puta', 'puta@example.com')
    const { agent: userB } = await registerAndLogin('putb', 'putb@example.com')

    const created = await userA.post('/api/v1/habits').send({
      name: 'Walk',
      schedule: { type: 'daily' }
    })
    const habitId = created.body.data._id

    const otherPut = await userB.put(`/api/v1/habits/${habitId}`).send({ name: 'Stolen' })
    expect(otherPut.status).toBe(404)
    expect(otherPut.body.error.code).toBe('NOT_FOUND')

    const emptyPut = await userA.put(`/api/v1/habits/${habitId}`).send({})
    expect(emptyPut.status).toBe(400)
    expect(emptyPut.body.error.code).toBe('VALIDATION_ERROR')

    const userIdInjectPut = await userA.put(`/api/v1/habits/${habitId}`).send({ userId: '000000000000000000000001' })
    expect(userIdInjectPut.status).toBe(400)
    expect(userIdInjectPut.body.error.code).toBe('VALIDATION_ERROR')

    const updated = await userA.put(`/api/v1/habits/${habitId}`).send({
      name: 'Brisk Walk',
      schedule: { type: 'weekdays', days: [1, 3, 5] },
      category: 'Health',
      color: '#10B981',
      minVersion: 'Walk 5 min',
      archived: true
    })

    expect(updated.status).toBe(200)
    expect(updated.body.data.name).toBe('Brisk Walk')
    expect(updated.body.data.schedule).toEqual({ type: 'weekdays', days: [1, 3, 5] })
    expect(updated.body.data.category).toBe('Health')
    expect(updated.body.data.color).toBe('#10B981')
    expect(updated.body.data.minVersion).toBe('Walk 5 min')
    expect(updated.body.data.archivedAt).toBeTruthy()

    const unarchived = await userA.put(`/api/v1/habits/${habitId}`).send({ archived: false })
    expect(unarchived.status).toBe(200)
    expect(unarchived.body.data.archivedAt).toBeNull()
  })

  test('GET /api/v1/habits handles legacy habits without schedule field and performs zero DB writes', async () => {
    const { agent, userId } = await registerAndLogin('legv1', 'legv1@example.com', 'UTC')
    const legacyHabit = await Habit.create({
      userId,
      name: 'Legacy Weekly',
      frequency: 'weekly'
    })

    const today = toDateKey(new Date(), 'UTC')
    await Completion.create({
      userId,
      habitId: legacyHabit._id,
      dateKey: today,
      status: 'done'
    })

    const res = await agent.get('/api/v1/habits')
    expect(res.status).toBe(200)
    expect(res.body.data).toHaveLength(1)
    expect(res.body.data[0].schedule).toEqual({ type: 'timesPerWeek', target: 1 })
    expect(res.body.data[0].currentStreak).toBe(1)
    expect(res.body.data[0].periodProgress).toEqual({ completed: 1, target: 1 })

    const rawAfter = await Habit.findById(legacyHabit._id).lean()
    expect(rawAfter.schedule).toBeUndefined()
  })

  test('DELETE /api/v1/habits/:id cascades to Completion rows for owner only (404 for another user)', async () => {
    const { agent: userA, userId: userAId } = await registerAndLogin('dela', 'dela@example.com')
    const { agent: userB } = await registerAndLogin('delb', 'delb@example.com')

    const created = await userA.post('/api/v1/habits').send({
      name: 'Journal',
      schedule: { type: 'daily' }
    })
    const habitId = created.body.data._id
    const today = toDateKey(new Date(), 'UTC')

    await Completion.create({ userId: userAId, habitId, dateKey: today, status: 'done' })

    const otherDel = await userB.delete(`/api/v1/habits/${habitId}`)
    expect(otherDel.status).toBe(404)
    expect(otherDel.body.error.code).toBe('NOT_FOUND')
    expect(await Completion.countDocuments({ habitId })).toBe(1)

    const ownerDel = await userA.delete(`/api/v1/habits/${habitId}`)
    expect(ownerDel.status).toBe(204)
    expect(await Habit.findById(habitId)).toBeNull()
    expect(await Completion.countDocuments({ habitId })).toBe(0)
  })

  test('T-11: Habit model defines (userId, archivedAt) index and archiving preserves completions and streaks across archive/unarchive', async () => {
    const indexes = Habit.schema.indexes()
    const hasArchivedIndex = indexes.some(
      ([fields]) => fields.userId === 1 && fields.archivedAt === 1
    )
    expect(hasArchivedIndex).toBe(true)

    const { agent, userId } = await registerAndLogin('archuser', 'arch@example.com', 'UTC')
    const created = await agent.post('/api/v1/habits').send({
      name: 'Morning Run',
      schedule: { type: 'daily' },
      category: 'Fitness',
      color: '#0D9488'
    })
    expect(created.status).toBe(201)
    const habitId = created.body.data._id

    const today = toDateKey(new Date(), 'UTC')
    const yesterday = addDaysToDateKey(today, -1)
    await Completion.insertMany([
      { userId, habitId, dateKey: yesterday, status: 'done' },
      { userId, habitId, dateKey: today, status: 'done' }
    ])

    // Archive habit
    const archiveRes = await agent.put(`/api/v1/habits/${habitId}`).send({ archived: true })
    expect(archiveRes.status).toBe(200)
    expect(archiveRes.body.data.archivedAt).toBeTruthy()
    expect(archiveRes.body.data.currentStreak).toBe(2)
    expect(archiveRes.body.data.bestStreak).toBe(2)

    // Excluded from default GET (archived=false)
    const activeRes = await agent.get('/api/v1/habits')
    expect(activeRes.status).toBe(200)
    expect(activeRes.body.data).toHaveLength(0)

    // Included in archived=true with preserved completions & streaks
    const archivedRes = await agent.get('/api/v1/habits?archived=true&category=Fitness&search=Morning')
    expect(archivedRes.status).toBe(200)
    expect(archivedRes.body.data).toHaveLength(1)
    expect(archivedRes.body.data[0]._id).toBe(habitId)
    expect(archivedRes.body.data[0].currentStreak).toBe(2)
    expect(archivedRes.body.data[0].bestStreak).toBe(2)
    expect(await Completion.countDocuments({ habitId })).toBe(2)

    // Unarchive habit and confirm it returns to default list with streak intact
    const unarchiveRes = await agent.put(`/api/v1/habits/${habitId}`).send({ archived: false })
    expect(unarchiveRes.status).toBe(200)
    expect(unarchiveRes.body.data.archivedAt).toBeNull()

    const restoredRes = await agent.get('/api/v1/habits')
    expect(restoredRes.status).toBe(200)
    expect(restoredRes.body.data).toHaveLength(1)
    expect(restoredRes.body.data[0]._id).toBe(habitId)
    expect(restoredRes.body.data[0].currentStreak).toBe(2)
  })

  test('Habit icon is optional, trimmed, max 40 chars, and can be set, updated, and cleared', async () => {
    const { agent } = await registerAndLogin('iconuser', 'icon@example.com', 'UTC')

    const tooLong = await agent.post('/api/v1/habits').send({
      name: 'Meditate',
      schedule: { type: 'daily' },
      icon: 'x'.repeat(41)
    })
    expect(tooLong.status).toBe(400)
    expect(tooLong.body.error.code).toBe('VALIDATION_ERROR')

    const created = await agent.post('/api/v1/habits').send({
      name: 'Meditate',
      schedule: { type: 'daily' },
      icon: '  spa  '
    })
    expect(created.status).toBe(201)
    expect(created.body.data.icon).toBe('spa')

    const habitId = created.body.data._id
    const updated = await agent.put(`/api/v1/habits/${habitId}`).send({
      icon: 'brain'
    })
    expect(updated.status).toBe(200)
    expect(updated.body.data.icon).toBe('brain')

    const cleared = await agent.put(`/api/v1/habits/${habitId}`).send({
      icon: null
    })
    expect(cleared.status).toBe(200)
    expect(cleared.body.data.icon).toBeUndefined()
  })
})
