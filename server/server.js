if (process.env.USE_CUSTOM_DNS === 'true') {
  const dns = require('node:dns')
  dns.setServers(['1.1.1.1', '8.8.8.8'])
}

if (process.env.NODE_ENV !== 'test') {
  require('dotenv').config()
}

const express = require('express')
const mongoose = require('mongoose')
const cookieParser = require('cookie-parser')
const cors = require('cors')
const helmet = require('helmet')
const connectDB = require('./database/db')
const { logger, httpLogger } = require('./config/logger')
const { apiLimiter } = require('./middleware/rate-limit')
const { noStorePrivate, noCache } = require('./middleware/cache-headers')

const authRouter = require('./routes/auth-router')
const userRouter = require('./routes/user-router')
const habitRouter = require('./routes/habit-router')
const v1Router = require('./routes/v1')
const internalRouter = require('./routes/internal')

const errorHandler = require('./middleware/error-handler')

const app = express()

app.set('trust proxy', 1)
app.use(helmet())

const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true)
    }
    const err = new Error('Not allowed by CORS')
    err.statusCode = 403
    err.code = 'CORS_NOT_ALLOWED'
    return callback(err)
  },
  credentials: true
}))

app.use(express.json())
app.use(cookieParser())
app.use(httpLogger)

app.get('/', (req, res) => {
  res.send('Welcome to the Habit tracker ')
})

app.get('/healthz', noCache, (req, res) => {
  const dbStates = ['disconnected', 'connected', 'connecting', 'disconnecting']
  const db = dbStates[mongoose.connection.readyState] || 'unknown'
  res.status(200).json({
    status: 'ok',
    uptime: process.uptime(),
    db
  })
})

app.use('/api', apiLimiter)
app.use('/api/auth', noStorePrivate, authRouter)
app.use('/api/user', noStorePrivate, userRouter)
app.use('/api/habits', noStorePrivate, habitRouter)
app.use('/api/v1', noStorePrivate, v1Router)
app.use('/api/internal', internalRouter)

app.use(errorHandler)

if (require.main === module) {
  connectDB()
  const PORT = process.env.PORT
  app.listen(PORT, () => {
    logger.info({ port: PORT }, 'Server running')
  })
}

module.exports = app
