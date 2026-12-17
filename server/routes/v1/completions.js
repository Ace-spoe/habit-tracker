const express = require('express')
const authmiddleware = require('../../middleware/auth-middleware')
const validate = require('../../middleware/validate')
const { getAllCompletionsRangeV1Schema } = require('../../schemas/v1.schema')
const { getAllCompletions } = require('../../controllers/v1/completions-controller')

const completionsRouter = express.Router()

completionsRouter.use(authmiddleware)

completionsRouter.get('/', validate(getAllCompletionsRangeV1Schema), getAllCompletions)

module.exports = completionsRouter
