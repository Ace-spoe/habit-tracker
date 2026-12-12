const express = require('express')
const authRouter = require('./auth')
const habitsRouter = require('./habits')
const userRouter = require('./user')
const statsRouter = require('./stats')
const meRouter = require('./me-router')
const pushRouter = require('./push')

const v1Router = express.Router()

v1Router.use('/auth', authRouter)
v1Router.use('/habits', habitsRouter)
v1Router.use('/user', userRouter)
v1Router.use('/stats', statsRouter)
v1Router.use('/me', meRouter)
v1Router.use('/push', pushRouter)

module.exports = v1Router
