process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-jwt-secret'
process.env.CLIENT_URL = 'http://localhost:5173'

const request = require('supertest')
const app = require('../server')
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./setup')
const {
  AVATAR_TRANSFORMATION,
  optimizeAvatarUrl,
  getAvatarUploadOptions
} = require('../utils/cloudinaryUrl')

describe('T-19 Performance headers & Cloudinary avatar transforms', () => {
  beforeAll(async () => {
    await connectTestDB()
  })

  afterEach(async () => {
    await clearTestDB()
  })

  afterAll(async () => {
    await disconnectTestDB()
  })

  describe('Cache-Control headers', () => {
    test('GET /healthz sets Cache-Control: no-cache', async () => {
      const res = await request(app).get('/healthz')
      expect(res.status).toBe(200)
      expect(res.headers['cache-control']).toBe('no-cache')
    })

    test('GET /api/v1/habits and /api/v1/auth/me set Cache-Control: private, no-store', async () => {
      await request(app).post('/api/v1/auth/register').send({
        username: 'perf_user',
        email: 'perf_user@example.com',
        password: 'Password123!'
      })

      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: 'perf_user@example.com',
        password: 'Password123!'
      })
      const cookie = loginRes.headers['set-cookie']

      const meRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Cookie', cookie)
      expect(meRes.status).toBe(200)
      expect(meRes.headers['cache-control']).toBe('private, no-store')

      const habitsRes = await request(app)
        .get('/api/v1/habits')
        .set('Cookie', cookie)
      expect(habitsRes.status).toBe(200)
      expect(habitsRes.headers['cache-control']).toBe('private, no-store')
    })
  })

  describe('Cloudinary avatar transformation helper', () => {
    test('inserts f_auto,q_auto,w_256,h_256,c_fill,g_face into Cloudinary upload URLs', () => {
      const rawUrl =
        'https://res.cloudinary.com/demo/image/upload/v1700000000/habit-tracker/profiles/avatar.png'
      const transformed = optimizeAvatarUrl(rawUrl)

      expect(AVATAR_TRANSFORMATION).toBe('f_auto,q_auto,w_256,h_256,c_fill,g_face')
      expect(transformed).toBe(
        'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_256,h_256,c_fill,g_face/v1700000000/habit-tracker/profiles/avatar.png'
      )
      // Idempotent if called again
      expect(optimizeAvatarUrl(transformed)).toBe(transformed)
    })

    test('leaves non-Cloudinary URLs and empty values unchanged', () => {
      expect(optimizeAvatarUrl('https://example.com/avatar.png')).toBe(
        'https://example.com/avatar.png'
      )
      expect(optimizeAvatarUrl('')).toBe('')
      expect(optimizeAvatarUrl(null)).toBeNull()
    })

    test('getAvatarUploadOptions configures folder and avatar transformation', () => {
      const opts = getAvatarUploadOptions()
      expect(opts.folder).toBe('habit-tracker/profiles')
      expect(JSON.stringify(opts)).toContain('w_256')
      expect(JSON.stringify(opts)).toContain('h_256')
      expect(JSON.stringify(opts)).toContain('c_fill')
      expect(JSON.stringify(opts)).toContain('g_face')
    })
  })
})
