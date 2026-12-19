const { z } = require('zod')
const { objectIdSchema } = require('./habit.schema')
const { dateKeySchema, scheduleSchema } = require('./v1.schema')

const weeklyNarrativeSchema = {
  body: z.object({}).optional()
}

const aiHistoryMessageSchema = z.object({
  role: z.enum(['user', 'model']),
  text: z.string().trim().min(1).max(1000)
})

const aiCommandSchema = {
  body: z.object({
    prompt: z.string().trim().min(1, 'Prompt is required').max(500, 'Prompt must be 500 characters or less'),
    history: z.array(aiHistoryMessageSchema).max(4, 'Maximum 2 prior follow-up turns allowed').optional()
  })
}

const suggestSizingSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Habit name must be at least 2 characters').max(100),
    schedule: scheduleSchema.optional()
  })
}

const completeHabitToolSchema = z.object({
  habitId: objectIdSchema.optional(),
  habitName: z.string().trim().min(1).max(100),
  dateKey: dateKeySchema.optional(),
  note: z.string().trim().max(300).optional()
}).strict()

const skipHabitToolSchema = z.object({
  habitId: objectIdSchema.optional(),
  habitName: z.string().trim().min(1).max(100),
  dateKey: dateKeySchema.optional(),
  note: z.string().trim().max(300).optional()
}).strict()

const createHabitToolSchema = z.object({
  name: z.string().trim().min(2).max(100),
  schedule: scheduleSchema,
  minVersion: z.string().trim().max(120).optional(),
  category: z.string().trim().max(50).optional()
}).strict()

const queryStatsToolSchema = z.object({
  range: z.union([z.literal(7), z.literal(30), z.literal(90)]).default(7)
}).strict()

const TOOL_SCHEMAS = {
  completeHabit: completeHabitToolSchema,
  skipHabit: skipHabitToolSchema,
  createHabit: createHabitToolSchema,
  queryStats: queryStatsToolSchema
}

const ALLOWED_TOOL_NAMES = Object.keys(TOOL_SCHEMAS)

/**
 * Validate a tool call name and argument payload against the strict allowlist.
 * Rejects unknown tool names and malformed argument payloads.
 */
function validateToolCall(toolName, args) {
  if (typeof toolName !== 'string' || !Object.prototype.hasOwnProperty.call(TOOL_SCHEMAS, toolName)) {
    return {
      ok: false,
      error: 'UNKNOWN_TOOL',
      message: `Tool "${String(toolName)}" is not allowed`
    }
  }

  const parsed = TOOL_SCHEMAS[toolName].safeParse(args ?? {})
  if (!parsed.success) {
    return {
      ok: false,
      error: 'INVALID_TOOL_ARGS',
      details: parsed.error.issues
    }
  }

  return {
    ok: true,
    tool: toolName,
    args: parsed.data
  }
}

module.exports = {
  weeklyNarrativeSchema,
  aiCommandSchema,
  suggestSizingSchema,
  TOOL_SCHEMAS,
  ALLOWED_TOOL_NAMES,
  validateToolCall
}
