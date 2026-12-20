const Habit = require('../../models/Habit')
const Completion = require('../../models/Completion')
const { isWithinBackdateWindow } = require('../../domain/dates')
const { getUserTimeZone, getEffectiveSchedule } = require('./habit-helpers')

const NOT_FOUND_ERROR = {
  error: {
    code: 'NOT_FOUND',
    message: 'Habit not found'
  }
}

const upsertCompletion = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const { id, dateKey } = req.params
    const { status, note } = req.body

    const habit = await Habit.findOne({ _id: id, userId }).lean()
    if (!habit) {
      return res.status(404).json(NOT_FOUND_ERROR)
    }

    const schedule = getEffectiveSchedule(habit)
    if (status === 'skipped' && (schedule.type === 'timesPerWeek' || schedule.type === 'timesPerMonth')) {
      return res.status(400).json({
        error: {
          code: 'SKIP_NOT_SUPPORTED',
          message: 'Skipped status is only supported for daily and weekdays schedules'
        }
      })
    }

    const timeZone = await getUserTimeZone(userId)
    if (!isWithinBackdateWindow(dateKey, new Date(), timeZone, 0)) {
      return res.status(400).json({
        error: {
          code: 'DATE_OUT_OF_WINDOW',
          message: 'dateKey must be today'
        }
      })
    }

    const update = note
      ? { $set: { userId, habitId: habit._id, dateKey, status, note } }
      : { $set: { userId, habitId: habit._id, dateKey, status }, $unset: { note: '' } }

    const completion = await Completion.findOneAndUpdate(
      { habitId: habit._id, userId, dateKey },
      update,
      {
        returnDocument: 'after',
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    ).lean()

    res.status(200).json({
      message: 'Completion saved',
      data: completion
    })
  } catch (error) {
    next(error)
  }
}

const deleteCompletion = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const { id, dateKey } = req.params

    const habit = await Habit.findOne({ _id: id, userId }).select('_id').lean()
    if (!habit) {
      return res.status(404).json(NOT_FOUND_ERROR)
    }

    const timeZone = await getUserTimeZone(userId)
    if (!isWithinBackdateWindow(dateKey, new Date(), timeZone, 0)) {
      return res.status(400).json({
        error: {
          code: 'DATE_OUT_OF_WINDOW',
          message: 'dateKey must be today'
        }
      })
    }

    await Completion.deleteOne({ habitId: habit._id, userId, dateKey })
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

const getCompletions = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const { id } = req.params
    const { from, to } = req.query

    const habit = await Habit.findOne({ _id: id, userId }).select('_id').lean()
    if (!habit) {
      return res.status(404).json(NOT_FOUND_ERROR)
    }

    const filter = { userId, habitId: habit._id }
    if (from || to) {
      filter.dateKey = {}
      if (from) filter.dateKey.$gte = from
      if (to) filter.dateKey.$lte = to
    }

    const completions = await Completion.find(filter)
      .sort({ dateKey: 1 })
      .lean()

    res.status(200).json({
      data: completions,
      range: {
        from: from || null,
        to: to || null
      }
    })
  } catch (error) {
    next(error)
  }
}

const getAllCompletions = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const { from, to } = req.query

    const [timeZone, completions] = await Promise.all([
      getUserTimeZone(userId),
      Completion.find({
        userId,
        dateKey: { $gte: from, $lte: to }
      })
        .select('_id habitId dateKey status note')
        .sort({ dateKey: 1, createdAt: 1 })
        .lean()
    ])

    res.status(200).json({
      from,
      to,
      timeZone,
      data: completions
    })
  } catch (error) {
    next(error)
  }
}

module.exports = {
  upsertCompletion,
  deleteCompletion,
  getCompletions,
  getAllCompletions
}
