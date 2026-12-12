const express = require('express')
const authmiddleware = require('../../middleware/auth-middleware')
const validate = require('../../middleware/validate')
const { exportMeV1Schema, emptyQueryV1Schema } = require('../../schemas/v1.schema')
const { exportMe, deleteMe } = require('../../controllers/v1/me-controller')

const meRouter = express.Router()

meRouter.use(authmiddleware)

meRouter.get('/export', validate(exportMeV1Schema), exportMe)
meRouter.delete('/', validate(emptyQueryV1Schema), deleteMe)

module.exports = meRouter
