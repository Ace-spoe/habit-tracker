const { z } = require('zod')

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format')
const frequencySchema = z.enum(['daily', 'weekly', 'monthly'])

const getHabitsSchema = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    sortBy: z.enum(['createdAt', 'name', 'streak']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
    search: z.string().max(100).optional(),
    frequency: frequencySchema.optional()
  })
}

const createHabitSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Habit name must be at least 2 characters').max(100),
    frequency: frequencySchema
  })
}

const updateHabitSchema = {
  params: z.object({
    id: objectIdSchema
  }),
  body: z.object({
    name: z.string().trim().min(2, 'Habit name must be at least 2 characters').max(100).optional(),
    frequency: frequencySchema.optional()
  }).refine(
    (data) => data.name !== undefined || data.frequency !== undefined,
    { message: 'At least one field (name or frequency) must be provided' }
  )
}

const habitIdParamSchema = {
  params: z.object({
    id: objectIdSchema
  })
}

module.exports = {
  objectIdSchema,
  getHabitsSchema,
  createHabitSchema,
  updateHabitSchema,
  habitIdParamSchema
}
