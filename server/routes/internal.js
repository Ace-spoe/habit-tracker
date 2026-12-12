const express = require('express')
const validate = require('../middleware/validate')
const { runRemindersSchema } = require('../schemas/push.schema')
const { runReminders } = require('../controllers/internal/reminders-controller')

const internalRouter = express.Router()

internalRouter.post('/reminders/run', validate(runRemindersSchema), runReminders)

module.exports = internalRouter
