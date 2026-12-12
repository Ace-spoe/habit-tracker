process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-jwt-secret'
process.env.CLIENT_URL = 'http://localhost:5173'

const request = require('supertest')
const app = require('../server')
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./setup')

describe('Auth API v1 (/api/v1/auth & /api/v1/user)', () => {
  beforeAll(async () => {
    await connectTestDB()
  })

  afterEach(async () => {
    await clearTestDB()
  })

  afterAll(async () => {
    await disconnectTestDB()
  })

  test('POST /api/v1/auth/register creates user with timezone (default UTC) and returns 201', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        username: 'alice_v1',
        email: 'alice_v1@example.com',
        password: 'Password123!'
      })

    expect(res.status).toBe(201)
    expect(res.body.success).toBe(true)
    expect(res.body.userId).toBeDefined()
  })

  test('POST /api/v1/auth/register enforces Zod validation (timezone, password, email) and duplicate check', async () => {
    const invalidTz = await request(app)
      .post('/api/v1/auth/register')
      .send({
        username: 'badtz_v1',
        email: 'badtz_v1@example.com',
        password: 'Password123!',
        timezone: 'Mars/Olympus_Mons'
      })

    expect(invalidTz.status).toBe(400)
    expect(invalidTz.body.error.code).toBe('VALIDATION_ERROR')
    expect(Array.isArray(invalidTz.body.error.details)).toBe(true)

    const nonStringPw = await request(app)
      .post('/api/v1/auth/register')
      .send({
        username: 'objpw_v1',
        email: 'objpw_v1@example.com',
        password: { $ne: '' }
      })

    expect(nonStringPw.status).toBe(400)
    expect(nonStringPw.body.error.code).toBe('VALIDATION_ERROR')

    await request(app).post('/api/v1/auth/register').send({
      username: 'dup_v1',
      email: 'dup_v1@example.com',
      password: 'Password123!'
    })

    const dup = await request(app).post('/api/v1/auth/register').send({
      username: 'dup_v1',
      email: 'dup_v1@example.com',
      password: 'Password123!'
    })

    expect(dup.status).toBe(400)
    expect(dup.body.error.code).toBe('USER_EXISTS')
  })

  test('POST /api/v1/auth/login sets HttpOnly SameSite=Lax cookie and returns timezone', async () => {
    await request(app).post('/api/v1/auth/register').send({
      username: 'ny_v1',
      email: 'ny_v1@example.com',
      password: 'Password123!',
      timezone: 'America/New_York'
    })

    const badPayload = await request(app).post('/api/v1/auth/login').send({
      email: 'ny_v1@example.com',
      password: { $ne: '' }
    })
    expect(badPayload.status).toBe(400)
    expect(badPayload.body.error.code).toBe('VALIDATION_ERROR')

    const wrongPw = await request(app).post('/api/v1/auth/login').send({
      email: 'ny_v1@example.com',
      password: 'WrongPassword1!'
    })
    expect(wrongPw.status).toBe(401)
    expect(wrongPw.body.error.code).toBe('INVALID_CREDENTIALS')

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'ny_v1@example.com',
      password: 'Password123!'
    })

    expect(loginRes.status).toBe(200)
    expect(loginRes.body.success).toBe(true)
    expect(loginRes.body.userData.email).toBe('ny_v1@example.com')
    expect(loginRes.body.userData.timezone).toBe('America/New_York')
    expect(loginRes.body.userData.password).toBeUndefined()

    const cookies = loginRes.headers['set-cookie']
    expect(cookies).toBeDefined()
    expect(cookies[0]).toMatch(/token=/)
    expect(cookies[0]).toMatch(/HttpOnly/i)
    expect(cookies[0]).toMatch(/SameSite=Lax/i)
  })

  test('GET /api/v1/auth/me requires cookie and returns user profile with timezone', async () => {
    const unauth = await request(app).get('/api/v1/auth/me')
    expect(unauth.status).toBe(401)
    expect(unauth.body.error.code).toBe('UNAUTHORIZED')

    const agent = request.agent(app)
    await agent.post('/api/v1/auth/register').send({
      username: 'me_v1',
      email: 'me_v1@example.com',
      password: 'Password123!',
      timezone: 'Europe/Istanbul'
    })
    await agent.post('/api/v1/auth/login').send({
      email: 'me_v1@example.com',
      password: 'Password123!'
    })

    const meRes = await agent.get('/api/v1/auth/me')
    expect(meRes.status).toBe(200)
    expect(meRes.body.success).toBe(true)
    expect(meRes.body.userData.email).toBe('me_v1@example.com')
    expect(meRes.body.userData.timezone).toBe('Europe/Istanbul')
    expect(meRes.body.userData.password).toBeUndefined()
  })

  test('POST /api/v1/auth/logout clears token cookie and PATCH /api/v1/user/profile updates timezone', async () => {
    const agent = request.agent(app)
    await agent.post('/api/v1/auth/register').send({
      username: 'logout_v1',
      email: 'logout_v1@example.com',
      password: 'Password123!'
    })
    await agent.post('/api/v1/auth/login').send({
      email: 'logout_v1@example.com',
      password: 'Password123!'
    })

    const patchBad = await agent.patch('/api/v1/user/profile').send({ timezone: 'Not/Valid' })
    expect(patchBad.status).toBe(400)
    expect(patchBad.body.error.code).toBe('VALIDATION_ERROR')

    const patchGood = await agent.patch('/api/v1/user/profile').send({ timezone: 'Asia/Tokyo' })
    expect(patchGood.status).toBe(200)
    expect(patchGood.body.userData.timezone).toBe('Asia/Tokyo')

    const logoutRes = await agent.post('/api/v1/auth/logout')
    expect(logoutRes.status).toBe(200)
    expect(logoutRes.body.success).toBe(true)
    expect(logoutRes.headers['set-cookie'][0]).toMatch(/token=;/)
  })
})
