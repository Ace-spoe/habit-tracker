const crypto = require('node:crypto')
const pino = require('pino')
const pinoHttp = require('pino-http')

const isTest = process.env.NODE_ENV === 'test'
const isDev = process.env.NODE_ENV === 'development'

const loggerOptions = {
  level: isTest ? 'silent' : (process.env.LOG_LEVEL || 'info'),
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.oldPassword',
      '*.newPassword',
      'req.body.password',
      'req.body.oldPassword',
      'req.body.newPassword'
    ],
    censor: '[REDACTED]'
  }
}

if (isDev) {
  loggerOptions.transport = {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'SYS:standard'
    }
  }
}

const logger = pino(loggerOptions)

const httpLogger = pinoHttp({
  logger,
  genReqId: (req, res) => {
    const existing = req.headers['x-request-id']
    const id = (typeof existing === 'string' && existing.trim())
      ? existing.trim()
      : crypto.randomUUID()
    res.setHeader('X-Request-Id', id)
    return id
  },
  customProps: (req) => ({
    ip: req.ip
  })
})

module.exports = {
  logger,
  httpLogger
}
