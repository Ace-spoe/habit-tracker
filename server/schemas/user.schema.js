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

const hhmmSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:mm format')

const reminderSettingsSchema = z.object({
  pausedAll: z.boolean().optional(),
  gentlePushEnabled: z.boolean().optional(),
  quietHours: z.object({
    enabled: z.boolean().optional(),
    start: hhmmSchema.optional(),
    end: hhmmSchema.optional()
  }).optional()
})

const updateProfileSchema = {
  body: z.object({
    timezone: timezoneSchema.optional(),
    reminderSettings: reminderSettingsSchema.optional(),
    weeklyDigestEnabled: z.boolean().optional()
  }).refine(
    (data) =>
      data.timezone !== undefined ||
      data.reminderSettings !== undefined ||
      data.weeklyDigestEnabled !== undefined,
    { message: 'At least one field (timezone, reminderSettings, or weeklyDigestEnabled) must be provided' }
  )
}

module.exports = {
  changePasswordSchema,
  updateProfileSchema,
  timezoneSchema,
  reminderSettingsSchema
}
