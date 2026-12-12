const express = require('express')
const authmiddleware = require('../../middleware/auth-middleware')
const validate = require('../../middleware/validate')
const { statsOverviewV1Schema } = require('../../schemas/v1.schema')
const { getOverview } = require('../../controllers/v1/stats-controller')

const statsRouter = express.Router()

statsRouter.get('/overview', authmiddleware, validate(statsOverviewV1Schema), getOverview)

module.exports = statsRouter
