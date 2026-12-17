const express = require('express')
const authRouter = require('./auth')
const habitsRouter = require('./habits')
const completionsRouter = require('./completions')
const userRouter = require('./user')
const statsRouter = require('./stats')
const meRouter = require('./me-router')
const pushRouter = require('./push')
const calendarRouter = require('./calendar')
const aiRouter = require('./ai')

const v1Router = express.Router()

v1Router.use('/auth', authRouter)
v1Router.use('/habits', habitsRouter)
v1Router.use('/completions', completionsRouter)
v1Router.use('/user', userRouter)
v1Router.use('/stats', statsRouter)
v1Router.use('/me', meRouter)
v1Router.use('/push', pushRouter)
v1Router.use('/calendar', calendarRouter)
v1Router.use('/ai', aiRouter)

module.exports = v1Router
