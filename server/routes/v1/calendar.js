const express = require('express')
const authmiddleware = require('../../middleware/auth-middleware')
const validate = require('../../middleware/validate')
const { emptyQueryV1Schema } = require('../../schemas/v1.schema')
const {
  rotateCalendarToken,
  revokeCalendarToken,
  getCalendarFeed
} = require('../../controllers/v1/calendar-controller')

const calendarRouter = express.Router()

calendarRouter.post('/token', authmiddleware, validate(emptyQueryV1Schema), rotateCalendarToken)
calendarRouter.delete('/token', authmiddleware, validate(emptyQueryV1Schema), revokeCalendarToken)
calendarRouter.get('/:token.ics', getCalendarFeed)

module.exports = calendarRouter
