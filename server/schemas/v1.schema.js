const { z } = require('zod')
const { isValidDateKey, addDaysToDateKey } = require('../domain/dates')
const { objectIdSchema } = require('./habit.schema')

const dateKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'dateKey must be in YYYY-MM-DD format')
  .refine(isValidDateKey, { message: 'Invalid calendar date' })

const uniqueWeekdaysSchema = z
  .array(z.number().int().min(1).max(7))
  .min(1, 'Select at least one weekday')
  .max(7)
  .transform((days) => [...new Set(days)].sort((a, b) => a - b))

const scheduleSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('daily')
  }),
  z.object({
    type: z.literal('weekdays'),
    days: uniqueWeekdaysSchema
  }),
  z.object({
    type: z.literal('timesPerWeek'),
    target: z.number().int().min(1).max(7)
  }),
  z.object({
    type: z.literal('timesPerMonth'),
    target: z.number().int().min(1).max(31)
  })
])

const reminderSchema = z.object({
  enabled: z.boolean(),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:mm format')
    .optional(),
  weekdays: uniqueWeekdaysSchema.optional()
})

const optionalTrimmedString = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? undefined : v))
    .optional()

const nullableTrimmedString = (max) =>
  z
    .union([
      z
        .string()
        .trim()
        .max(max)
        .transform((v) => (v === '' ? null : v)),
      z.null()
    ])
    .optional()

const getHabitsV1Schema = {
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sort: z.enum(['createdAt', 'name', 'streak', '-createdAt', '-name', '-streak']).optional(),
    sortBy: z.enum(['createdAt', 'name', 'streak']).optional(),
    order: z.enum(['asc', 'desc']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
    search: z.string().trim().max(100).optional(),
    category: z.string().trim().max(50).optional(),
    archived: z.enum(['true', 'false', 'all']).default('false')
  })
}

const createHabitV1Schema = {
  body: z.object({
    name: z.string().trim().min(2, 'Habit name must be at least 2 characters').max(100),
    schedule: scheduleSchema,
    category: optionalTrimmedString(50),
    icon: optionalTrimmedString(40),
    color: optionalTrimmedString(30),
    minVersion: optionalTrimmedString(120),
    startDate: dateKeySchema.optional(),
    reminder: reminderSchema.optional()
  })
}

const updateHabitV1Schema = {
  params: z.object({
    id: objectIdSchema
  }),
  body: z
    .object({
      name: z.string().trim().min(2, 'Habit name must be at least 2 characters').max(100).optional(),
      schedule: scheduleSchema.optional(),
      category: nullableTrimmedString(50),
      icon: nullableTrimmedString(40),
      color: nullableTrimmedString(30),
      minVersion: nullableTrimmedString(120),
      startDate: dateKeySchema.optional(),
      reminder: z.union([reminderSchema, z.null()]).optional(),
      archived: z.boolean().optional(),
      archivedAt: z.union([z.iso.datetime(), z.null()]).optional()
    })
    .refine((data) => Object.values(data).some((v) => v !== undefined), {
      message: 'At least one updatable field must be provided'
    })
}

const habitIdParamV1Schema = {
  params: z.object({
    id: objectIdSchema
  })
}

const restartSmallerV1Schema = {
  params: z.object({
    id: objectIdSchema
  }),
  body: z
    .object({
      minVersion: optionalTrimmedString(120),
      name: z.string().trim().min(2, 'Habit name must be at least 2 characters').max(100).optional(),
      schedule: scheduleSchema.optional(),
      dismissOnly: z.boolean().optional()
    })
    .default({})
}

const upsertCompletionV1Schema = {
  params: z.object({
    id: objectIdSchema,
    dateKey: dateKeySchema
  }),
  body: z.object({
    status: z.enum(['done', 'skipped']),
    note: z
      .union([
        z
          .string()
          .trim()
          .max(500, 'Note must be 500 characters or less')
          .transform((v) => (v === '' ? null : v)),
        z.null()
      ])
      .optional()
  })
}

const deleteCompletionV1Schema = {
  params: z.object({
    id: objectIdSchema,
    dateKey: dateKeySchema
  })
}

const getCompletionsRangeV1Schema = {
  params: z.object({
    id: objectIdSchema
  }),
  query: z
    .object({
      from: dateKeySchema.optional(),
      to: dateKeySchema.optional()
    })
    .refine((q) => !q.from || !q.to || q.from <= q.to, {
      message: '`from` must be on or before `to`'
    })
}

const getAllCompletionsRangeV1Schema = {
  query: z
    .object({
      from: dateKeySchema,
      to: dateKeySchema
    })
    .refine((q) => !isValidDateKey(q.from) || !isValidDateKey(q.to) || q.from <= q.to, {
      message: '`from` must be on or before `to`'
    })
    .refine(
      (q) => {
        if (!isValidDateKey(q.from) || !isValidDateKey(q.to)) return true
        return q.to <= addDaysToDateKey(q.from, 92)
      },
      {
        message: 'Date range must not exceed 93 days'
      }
    )
}

const { statsOverviewV1Schema } = require('./stats.schema')

const emptyQueryV1Schema = {
  query: z.object({})
}

const exportMeV1Schema = {
  query: z.object({
    format: z.enum(['json', 'csv']).default('json')
  })
}

module.exports = {
  dateKeySchema,
  scheduleSchema,
  reminderSchema,
  getHabitsV1Schema,
  createHabitV1Schema,
  updateHabitV1Schema,
  habitIdParamV1Schema,
  restartSmallerV1Schema,
  upsertCompletionV1Schema,
  deleteCompletionV1Schema,
  getCompletionsRangeV1Schema,
  getAllCompletionsRangeV1Schema,
  statsOverviewV1Schema,
  emptyQueryV1Schema,
  exportMeV1Schema
}
