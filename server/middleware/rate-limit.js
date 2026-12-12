const { rateLimit, ipKeyGenerator } = require('express-rate-limit')

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000

const rateLimitHandler = (message) => (req, res) => {
  res.status(429).json({
    error: {
      code: 'RATE_LIMITED',
      message
    }
  })
}

const authLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES_MS,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => {
    const ip = ipKeyGenerator(req.ip || '')
    const email = typeof req.body?.email === 'string'
      ? req.body.email.trim().toLowerCase()
      : ''
    return `${ip}:${email}`
  },
  handler: rateLimitHandler('Too many authentication attempts, please try again later.')
})

const apiLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES_MS,
  limit: 200,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip || ''),
  handler: rateLimitHandler('Too many requests, please try again later.')
})

module.exports = {
  authLimiter,
  apiLimiter
}
