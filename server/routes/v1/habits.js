const express = require('express')
const authmiddleware = require('../../middleware/auth-middleware')
const validate = require('../../middleware/validate')
const {
  getHabitsV1Schema,
  createHabitV1Schema,
  updateHabitV1Schema,
  habitIdParamV1Schema,
  restartSmallerV1Schema,
  upsertCompletionV1Schema,
  deleteCompletionV1Schema,
  getCompletionsRangeV1Schema
} = require('../../schemas/v1.schema')
const {
  getHabits,
  createHabit,
  updateHabit,
  deleteHabit,
  restartSmaller
} = require('../../controllers/v1/habits-controller')
const {
  upsertCompletion,
  deleteCompletion,
  getCompletions
} = require('../../controllers/v1/completions-controller')

const habitsRouter = express.Router()

habitsRouter.use(authmiddleware)

habitsRouter.get('/', validate(getHabitsV1Schema), getHabits)
habitsRouter.post('/', validate(createHabitV1Schema), createHabit)
habitsRouter.put('/:id', validate(updateHabitV1Schema), updateHabit)
habitsRouter.post('/:id/restart-smaller', validate(restartSmallerV1Schema), restartSmaller)
habitsRouter.delete('/:id', validate(habitIdParamV1Schema), deleteHabit)

habitsRouter.get('/:id/completions', validate(getCompletionsRangeV1Schema), getCompletions)
habitsRouter.put('/:id/completions/:dateKey', validate(upsertCompletionV1Schema), upsertCompletion)
habitsRouter.delete('/:id/completions/:dateKey', validate(deleteCompletionV1Schema), deleteCompletion)

module.exports = habitsRouter
