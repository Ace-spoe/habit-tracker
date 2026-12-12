const { z } = require('zod')

const subscribePushSchema = {
  body: z.object({
    endpoint: z.url('Invalid push endpoint URL').max(2048),
    keys: z.object({
      p256dh: z.string().trim().min(1, 'p256dh key is required'),
      auth: z.string().trim().min(1, 'auth key is required')
    }),
    userAgent: z.string().trim().max(500).optional()
  })
}

const unsubscribePushSchema = {
  body: z.object({
    endpoint: z.url('Invalid push endpoint URL').max(2048)
  })
}

const runRemindersSchema = {
  query: z.object({})
}

module.exports = {
  subscribePushSchema,
  unsubscribePushSchema,
  runRemindersSchema
}
