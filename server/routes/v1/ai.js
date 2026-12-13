const express = require('express')
const authmiddleware = require('../../middleware/auth-middleware')
const validate = require('../../middleware/validate')
const {
  weeklyNarrativeSchema,
  aiCommandSchema,
  suggestSizingSchema
} = require('../../schemas/ai.schema')
const {
  getStatus,
  weeklyNarrative,
  command,
  suggestSizing
} = require('../../controllers/v1/ai-controller')

const aiRouter = express.Router()

aiRouter.get('/status', authmiddleware, getStatus)
aiRouter.post('/weekly-narrative', authmiddleware, validate(weeklyNarrativeSchema), weeklyNarrative)
aiRouter.post('/command', authmiddleware, validate(aiCommandSchema), command)
aiRouter.post('/suggest-sizing', authmiddleware, validate(suggestSizingSchema), suggestSizing)

module.exports = aiRouter
