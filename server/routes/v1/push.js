const express = require('express')
const authmiddleware = require('../../middleware/auth-middleware')
const validate = require('../../middleware/validate')
const { subscribePushSchema, unsubscribePushSchema } = require('../../schemas/push.schema')
const { subscribe, unsubscribe } = require('../../controllers/v1/push-controller')

const pushRouter = express.Router()

pushRouter.use(authmiddleware)

pushRouter.post('/subscribe', validate(subscribePushSchema), subscribe)
pushRouter.delete('/subscribe', validate(unsubscribePushSchema), unsubscribe)

module.exports = pushRouter
