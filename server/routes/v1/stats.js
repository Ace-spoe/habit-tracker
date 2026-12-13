const express = require('express')
const authmiddleware = require('../../middleware/auth-middleware')
const validate = require('../../middleware/validate')
const { statsOverviewV1Schema, emptyQueryV1Schema } = require('../../schemas/v1.schema')
const { getOverview, getWeeklyReview } = require('../../controllers/v1/stats-controller')

const statsRouter = express.Router()

statsRouter.get('/overview', authmiddleware, validate(statsOverviewV1Schema), getOverview)
statsRouter.get('/weekly-review', authmiddleware, validate(emptyQueryV1Schema), getWeeklyReview)

module.exports = statsRouter
