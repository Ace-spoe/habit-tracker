const { z } = require('zod')

const statsOverviewV1Schema = {
  query: z.object({
    range: z.coerce
      .number()
      .int()
      .refine((v) => v === 7 || v === 30 || v === 90, {
        message: 'range must be 7, 30, or 90'
      })
      .default(30)
  })
}

module.exports = {
  statsOverviewV1Schema
}
