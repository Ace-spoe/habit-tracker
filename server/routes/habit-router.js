const express = require('express')
const authmiddleware = require('../middleware/auth-middleware')
const validate = require('../middleware/validate')
const {
  getHabitsSchema,
  createHabitSchema,
  updateHabitSchema,
  habitIdParamSchema
} = require('../schemas/habit.schema')
const {
  getHabits,
  postHabit,
  deleteHabit,
  changeHabit,
  modifyHabit
} = require('../controllers/habit-controller')

const habitRouter = express.Router()

habitRouter.get('/', authmiddleware, validate(getHabitsSchema), getHabits)
habitRouter.post('/', authmiddleware, validate(createHabitSchema), postHabit)
habitRouter.delete('/:id', authmiddleware, validate(habitIdParamSchema), deleteHabit)
habitRouter.put('/:id', authmiddleware, validate(updateHabitSchema), changeHabit)
habitRouter.patch('/:id/complete', authmiddleware, validate(habitIdParamSchema), modifyHabit)

module.exports = habitRouter
