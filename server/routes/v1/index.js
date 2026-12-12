const express = require('express')
const authRouter = require('./auth')
const habitsRouter = require('./habits')
const userRouter = require('./user')
const statsRouter = require('./stats')
const meRouter = require('./me-router')

const v1Router = express.Router()

v1Router.use('/auth', authRouter)
v1Router.use('/habits', habitsRouter)
v1Router.use('/user', userRouter)
v1Router.use('/stats', statsRouter)
v1Router.use('/me', meRouter)

module.exports = v1Router
