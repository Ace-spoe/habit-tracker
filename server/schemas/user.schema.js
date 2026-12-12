const { z } = require('zod')

const isValidTimeZone = (timeZone) => {
  try {
    Intl.DateTimeFormat(undefined, { timeZone })
    return true
  } catch {
    return false
  }
}

const timezoneSchema = z
  .string()
  .trim()
  .min(1, 'Timezone is required')
  .refine(isValidTimeZone, { message: 'Invalid IANA timezone' })

const changePasswordSchema = {
  body: z.object({
    oldPassword: z.string().min(1, 'Current password is required').max(128),
    newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128)
  })
}

const updateProfileSchema = {
  body: z.object({
    timezone: timezoneSchema
  })
}

module.exports = {
  changePasswordSchema,
  updateProfileSchema,
  timezoneSchema
}
