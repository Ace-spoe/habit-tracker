const { z } = require('zod')

const changePasswordSchema = {
  body: z.object({
    oldPassword: z.string().min(1, 'Current password is required').max(128),
    newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128)
  })
}

module.exports = {
  changePasswordSchema
}
