const express = require('express')
const {
  register,
  login,
  logout,
  getMe,
  forgotPassword,
  resetPassword
} = require('../../controllers/auth-controller')
const authmiddleware = require('../../middleware/auth-middleware')
const validate = require('../../middleware/validate')
const { authLimiter } = require('../../middleware/rate-limit')
const {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema
} = require('../../schemas/auth.schema')
const { emptyQueryV1Schema } = require('../../schemas/v1.schema')

const authRouter = express.Router()

authRouter.post('/register', authLimiter, validate(registerSchema), register)
authRouter.post('/login', authLimiter, validate(loginSchema), login)
authRouter.post('/logout', authmiddleware, validate(emptyQueryV1Schema), logout)
authRouter.get('/me', authmiddleware, validate(emptyQueryV1Schema), getMe)
authRouter.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), forgotPassword)
authRouter.post('/reset-password', authLimiter, validate(resetPasswordSchema), resetPassword)

module.exports = authRouter
