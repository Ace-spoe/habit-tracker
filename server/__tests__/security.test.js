process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-jwt-secret'
process.env.CLIENT_URL = 'http://localhost:5173,https://app.example.com'

const request = require('supertest')
const app = require('../server')
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./setup')

describe('Security baseline (T-02)', () => {
  beforeAll(async () => {
    await connectTestDB()
  })

  afterEach(async () => {
    await clearTestDB()
  })

  afterAll(async () => {
    await disconnectTestDB()
  })

  test('GET /healthz returns 200 with status, uptime, and db state', async () => {
    const res = await request(app).get('/healthz')
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('ok')
    expect(typeof res.body.uptime).toBe('number')
    expect(res.body.db).toBe('connected')
  })

  test('Helmet security headers and X-Request-Id are present', async () => {
    const res = await request(app).get('/healthz')
    expect(res.headers['x-content-type-options']).toBe('nosniff')
    expect(res.headers['x-frame-options']).toBeDefined()
    expect(res.headers['x-request-id']).toBeDefined()

    const customIdRes = await request(app)
      .get('/healthz')
      .set('X-Request-Id', 'req-custom-123')
    expect(customIdRes.headers['x-request-id']).toBe('req-custom-123')
  })

  test('CORS allowlist allows configured origins and rejects disallowed origin', async () => {
    const allowed = await request(app)
      .get('/healthz')
      .set('Origin', 'https://app.example.com')
    expect(allowed.status).toBe(200)
    expect(allowed.headers['access-control-allow-origin']).toBe('https://app.example.com')
    expect(allowed.headers['access-control-allow-credentials']).toBe('true')

    const disallowed = await request(app)
      .get('/healthz')
      .set('Origin', 'https://evil.example.com')
    expect(disallowed.status).toBe(403)
    expect(disallowed.body.error).toBeDefined()
    expect(disallowed.body.error.code).toBe('CORS_NOT_ALLOWED')
  })

  test('Zod validation rejects non-string password object with 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'victim@example.com',
        password: { $ne: '' }
      })

    expect(res.status).toBe(400)
    expect(res.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: expect.any(String),
        details: expect.arrayContaining([
          expect.objectContaining({
            path: 'body.password',
            message: expect.any(String)
          })
        ])
      }
    })
  })

  test('Zod validation enforces minimum 8 character password on register', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        username: 'shortpw',
        email: 'shortpw@example.com',
        password: 'short'
      })

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(res.body.error.details.some((d) => d.path === 'body.password')).toBe(true)
  })

  test('Strict rate limiter returns 429 on 11th login attempt for same IP+email without blocking other emails', async () => {
    const targetEmail = 'ratelimit@example.com'

    for (let i = 0; i < 10; i++) {
      const attempt = await request(app)
        .post('/api/auth/login')
        .send({ email: targetEmail, password: 'WrongPassword1!' })
      expect(attempt.status).toBe(401)
    }

    const eleventh = await request(app)
      .post('/api/auth/login')
      .send({ email: '  RateLimit@Example.COM ', password: 'WrongPassword1!' })
    expect(eleventh.status).toBe(429)
    expect(eleventh.body.error.code).toBe('RATE_LIMITED')

    const otherEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'different@example.com', password: 'WrongPassword1!' })
    expect(otherEmail.status).toBe(401)
  })
})
