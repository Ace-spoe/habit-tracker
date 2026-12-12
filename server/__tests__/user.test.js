process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-jwt-secret'
process.env.CLIENT_URL = 'http://localhost:5173'

const request = require('supertest')
const app = require('../server')
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./setup')

describe('User Profile API (/api/user)', () => {
  beforeAll(async () => {
    await connectTestDB()
  })

  afterEach(async () => {
    await clearTestDB()
  })

  afterAll(async () => {
    await disconnectTestDB()
  })

  test('PATCH /api/user/profile requires authentication (401)', async () => {
    const res = await request(app)
      .patch('/api/user/profile')
      .send({ timezone: 'Europe/London' })

    expect(res.status).toBe(401)
    expect(res.body.error).toBeDefined()
    expect(res.body.error.code).toBe('UNAUTHORIZED')
  })

  test('PATCH /api/user/profile updates timezone for authenticated user', async () => {
    const agent = request.agent(app)
    await agent.post('/api/auth/register').send({
      username: 'alice',
      email: 'alice@example.com',
      password: 'Password123!'
    })
    await agent.post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123!'
    })

    const res = await agent
      .patch('/api/user/profile')
      .send({ timezone: 'Asia/Tokyo' })

    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
    expect(res.body.userData.timezone).toBe('Asia/Tokyo')

    const meRes = await agent.get('/api/auth/me')
    expect(meRes.status).toBe(200)
    expect(meRes.body.userData.timezone).toBe('Asia/Tokyo')
  })

  test('PATCH /api/user/profile rejects invalid IANA timezone with 400', async () => {
    const agent = request.agent(app)
    await agent.post('/api/auth/register').send({
      username: 'alice',
      email: 'alice@example.com',
      password: 'Password123!'
    })
    await agent.post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123!'
    })

    const res = await agent
      .patch('/api/user/profile')
      .send({ timezone: 'Invalid/Timezone' })

    expect(res.status).toBe(400)
    expect(res.body.error).toBeDefined()
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
  })
})
