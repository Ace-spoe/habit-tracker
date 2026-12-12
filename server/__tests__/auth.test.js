process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-jwt-secret'
process.env.CLIENT_URL = 'http://localhost:5173'

const request = require('supertest')
const app = require('../server')
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./setup')

describe('Auth API characterization (/api/auth)', () => {
  beforeAll(async () => {
    await connectTestDB()
  })

  afterEach(async () => {
    await clearTestDB()
  })

  afterAll(async () => {
    await disconnectTestDB()
  })

  test('POST /api/auth/register creates a user and returns 201', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        username: 'alice',
        email: 'alice@example.com',
        password: 'Password123!'
      })

    expect(res.status).toBe(201)
    expect(res.body.success).toBe(true)
    expect(res.body.userId).toBeDefined()
  })

  test('POST /api/auth/register rejects missing fields and duplicates with 400', async () => {
    const missing = await request(app)
      .post('/api/auth/register')
      .send({ email: 'alice@example.com' })
    expect(missing.status).toBe(400)
    expect(missing.body.error).toBeDefined()
    expect(missing.body.error.code).toBe('VALIDATION_ERROR')
    expect(Array.isArray(missing.body.error.details)).toBe(true)

    await request(app).post('/api/auth/register').send({
      username: 'alice',
      email: 'alice@example.com',
      password: 'Password123!'
    })

    const dup = await request(app).post('/api/auth/register').send({
      username: 'alice',
      email: 'alice@example.com',
      password: 'Password123!'
    })
    expect(dup.status).toBe(400)
    expect(dup.body.error).toBeDefined()
    expect(dup.body.error.code).toBe('USER_EXISTS')
  })

  test('POST /api/auth/login sets httpOnly token cookie on valid credentials', async () => {
    await request(app).post('/api/auth/register').send({
      username: 'bob',
      email: 'bob@example.com',
      password: 'Password123!'
    })

    const res = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'Password123!'
    })

    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
    expect(res.body.userData.email).toBe('bob@example.com')
    const cookies = res.headers['set-cookie']
    expect(cookies).toBeDefined()
    expect(cookies[0]).toMatch(/token=/)
    expect(cookies[0]).toMatch(/HttpOnly/i)
  })

  test('POST /api/auth/login returns 401 for wrong password or unknown email', async () => {
    await request(app).post('/api/auth/register').send({
      username: 'bob',
      email: 'bob@example.com',
      password: 'Password123!'
    })

    const wrongPw = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'WrongPassword!'
    })
    expect(wrongPw.status).toBe(401)
    expect(wrongPw.body.error.code).toBe('INVALID_CREDENTIALS')

    const unknown = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'Password123!'
    })
    expect(unknown.status).toBe(401)
    expect(unknown.body.error.code).toBe('INVALID_CREDENTIALS')
  })

  test('GET /api/auth/me returns 401 without cookie and 200 with cookie', async () => {
    const unauth = await request(app).get('/api/auth/me')
    expect(unauth.status).toBe(401)
    expect(unauth.body.error.code).toBe('UNAUTHORIZED')

    const agent = request.agent(app)
    await agent.post('/api/auth/register').send({
      username: 'carol',
      email: 'carol@example.com',
      password: 'Password123!'
    })
    await agent.post('/api/auth/login').send({
      email: 'carol@example.com',
      password: 'Password123!'
    })

    const me = await agent.get('/api/auth/me')
    expect(me.status).toBe(200)
    expect(me.body.success).toBe(true)
    expect(me.body.userData.email).toBe('carol@example.com')
    expect(me.body.userData.password).toBeUndefined()
  })

  test('POST /api/auth/logout clears the token cookie', async () => {
    const agent = request.agent(app)
    await agent.post('/api/auth/register').send({
      username: 'dave',
      email: 'dave@example.com',
      password: 'Password123!'
    })
    await agent.post('/api/auth/login').send({
      email: 'dave@example.com',
      password: 'Password123!'
    })

    const res = await agent.post('/api/auth/logout')
    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
    expect(res.headers['set-cookie'][0]).toMatch(/token=;/)
  })
})
