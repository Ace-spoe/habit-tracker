const { z } = require('zod')
const { timezoneSchema } = require('./user.schema')

const emailSchema = z.string().trim().toLowerCase().pipe(z.email('Invalid email address'))

const registerSchema = {
  body: z.object({
    username: z.string().trim().min(2, 'Username must be at least 2 characters').max(50),
    email: emailSchema,
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    timezone: timezoneSchema.optional()
  })
}

const loginSchema = {
  body: z.object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required').max(128)
  })
}

const forgotPasswordSchema = {
  body: z.object({
    email: emailSchema
  })
}

const resetPasswordSchema = {
  body: z.object({
    token: z.string().trim().min(1, 'Reset token is required').max(256),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128)
  })
}

module.exports = {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema
}
