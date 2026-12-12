process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-jwt-secret'
process.env.CLIENT_URL = 'http://localhost:5173'

const request = require('supertest')
const app = require('../server')
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./setup')

async function registerAndLogin(username, email) {
  const agent = request.agent(app)
  await agent.post('/api/auth/register').send({
    username,
    email,
    password: 'Password123!'
  })
  await agent.post('/api/auth/login').send({
    email,
    password: 'Password123!'
  })
  return agent
}

describe('Habits API characterization (/api/habits)', () => {
  beforeAll(async () => {
    await connectTestDB()
  })

  afterEach(async () => {
    await clearTestDB()
  })

  afterAll(async () => {
    await disconnectTestDB()
  })

  test('GET /api/habits returns 401 when unauthenticated', async () => {
    const res = await request(app).get('/api/habits')
    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('UNAUTHORIZED')
  })

  test('POST /api/habits creates a habit and rejects missing fields', async () => {
    const agent = await registerAndLogin('u1', 'u1@example.com')

    const bad = await agent.post('/api/habits').send({ name: 'Read' })
    expect(bad.status).toBe(400)
    expect(bad.body.error.code).toBe('VALIDATION_ERROR')

    const created = await agent
      .post('/api/habits')
      .send({ name: 'Read 10 pages', frequency: 'daily' })
    expect(created.status).toBe(201)
    expect(created.body.data.name).toBe('Read 10 pages')
    expect(created.body.data.frequency).toBe('daily')
    expect(created.body.data.streak).toBe(0)
  })

  test('GET /api/habits supports search (with regex chars), frequency filter, and pagination', async () => {
    const agent = await registerAndLogin('u2', 'u2@example.com')
    await agent.post('/api/habits').send({ name: 'C++ practice', frequency: 'daily' })
    await agent.post('/api/habits').send({ name: 'Run 5k', frequency: 'weekly' })
    await agent.post('/api/habits').send({ name: 'Meditate', frequency: 'daily' })

    const searchRes = await agent.get('/api/habits?search=C%2B%2B')
    expect(searchRes.status).toBe(200)
    expect(searchRes.body.data).toHaveLength(1)
    expect(searchRes.body.data[0].name).toBe('C++ practice')

    const freqRes = await agent.get('/api/habits?frequency=weekly')
    expect(freqRes.status).toBe(200)
    expect(freqRes.body.data).toHaveLength(1)
    expect(freqRes.body.data[0].name).toBe('Run 5k')

    const pageRes = await agent.get('/api/habits?limit=2&page=2')
    expect(pageRes.status).toBe(200)
    expect(pageRes.body.data).toHaveLength(1)
    expect(pageRes.body.pagination.totalItems).toBe(3)
    expect(pageRes.body.pagination.totalPages).toBe(2)
  })

  test('PUT /api/habits/:id updates name and frequency', async () => {
    const agent = await registerAndLogin('u3', 'u3@example.com')
    const created = await agent
      .post('/api/habits')
      .send({ name: 'Walk', frequency: 'daily' })
    const id = created.body.data._id

    const updated = await agent
      .put(`/api/habits/${id}`)
      .send({ name: 'Brisk Walk', frequency: 'weekly' })
    expect(updated.status).toBe(200)
    expect(updated.body.data.name).toBe('Brisk Walk')
    expect(updated.body.data.frequency).toBe('weekly')
  })

  test('PATCH /api/habits/:id/complete toggles today completion on and off', async () => {
    const agent = await registerAndLogin('u4', 'u4@example.com')
    const created = await agent
      .post('/api/habits')
      .send({ name: 'Stretch', frequency: 'daily' })
    const id = created.body.data._id

    const firstToggle = await agent.patch(`/api/habits/${id}/complete`)
    expect(firstToggle.status).toBe(200)
    expect(firstToggle.body.completed).toBe(true)
    expect(firstToggle.body.data.streak).toBe(1)
    expect(firstToggle.body.data.completedDates).toHaveLength(1)

    const secondToggle = await agent.patch(`/api/habits/${id}/complete`)
    expect(secondToggle.status).toBe(200)
    expect(secondToggle.body.completed).toBe(false)
    expect(secondToggle.body.data.streak).toBe(0)
    expect(secondToggle.body.data.completedDates).toHaveLength(0)
  })

  test('DELETE /api/habits/:id returns 204 and removes habit', async () => {
    const agent = await registerAndLogin('u5', 'u5@example.com')
    const created = await agent
      .post('/api/habits')
      .send({ name: 'Journal', frequency: 'daily' })
    const id = created.body.data._id

    const del = await agent.delete(`/api/habits/${id}`)
    expect(del.status).toBe(204)

    const list = await agent.get('/api/habits')
    expect(list.body.data).toHaveLength(0)
  })

  test('ownership isolation: user B cannot modify, complete, or delete user A habit', async () => {
    const userA = await registerAndLogin('owner', 'owner@example.com')
    const userB = await registerAndLogin('other', 'other@example.com')

    const created = await userA
      .post('/api/habits')
      .send({ name: 'Private habit', frequency: 'daily' })
    const id = created.body.data._id

    expect((await userB.put(`/api/habits/${id}`).send({ name: 'Hacked' })).status).toBe(404)
    expect((await userB.patch(`/api/habits/${id}/complete`)).status).toBe(404)
    expect((await userB.delete(`/api/habits/${id}`)).status).toBe(404)
  })
})
