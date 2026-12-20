const { z } = require('zod')
const { isValidDateKey } = require('../domain/dates')

const statsDateKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'dateKey must be in YYYY-MM-DD format')
  .refine(isValidDateKey, { message: 'Invalid calendar date' })

const statsOverviewV1Schema = {
  query: z.object({
    range: z.coerce
      .number()
      .int()
      .refine((v) => v === 1 || v === 7 || v === 30 || v === 90, {
        message: 'range must be 1, 7, 30, or 90'
      })
      .default(30),
    dateKey: statsDateKeySchema.optional()
  })
}

module.exports = {
  statsOverviewV1Schema
}
