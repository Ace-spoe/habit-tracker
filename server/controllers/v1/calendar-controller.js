const crypto = require('node:crypto')
const Habit = require('../../models/Habit')
const HabitUser = require('../../models/User')
const { buildHabitCalendarIcs } = require('../../domain/ics')

function hashCalendarToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

const rotateCalendarToken = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const token = crypto.randomBytes(32).toString('hex')
    const tokenHash = hashCalendarToken(token)

    const user = await HabitUser.findByIdAndUpdate(
      userId,
      { $set: { calendarTokenHash: tokenHash } },
      { new: true }
    )
      .select('_id')
      .lean()

    if (!user) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'User not found'
        }
      })
    }

    res.status(200).json({
      token,
      feedPath: `/api/v1/calendar/${token}.ics`
    })
  } catch (error) {
    next(error)
  }
}

const revokeCalendarToken = async (req, res, next) => {
  try {
    const { userId } = req.userInfo

    const user = await HabitUser.findByIdAndUpdate(
      userId,
      { $unset: { calendarTokenHash: 1 } },
      { new: true }
    )
      .select('_id')
      .lean()

    if (!user) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'User not found'
        }
      })
    }

    res.status(200).json({
      message: 'Calendar feed token revoked'
    })
  } catch (error) {
    next(error)
  }
}

const getCalendarFeed = async (req, res, next) => {
  try {
    const { token } = req.params
    if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Calendar feed not found'
        }
      })
    }

    const tokenHash = hashCalendarToken(token)
    const user = await HabitUser.findOne({ calendarTokenHash: tokenHash })
      .select('_id timezone')
      .lean()

    if (!user) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Calendar feed not found'
        }
      })
    }

    const timeZone = typeof user.timezone === 'string' && user.timezone.trim() !== ''
      ? user.timezone.trim()
      : 'UTC'

    const habits = await Habit.find({ userId: user._id, archivedAt: null })
      .select('_id name schedule frequency minVersion startDate reminder archivedAt')
      .lean()

    const ics = buildHabitCalendarIcs({
      habits,
      now: new Date(),
      timeZone
    })

    res.set('Content-Type', 'text/calendar; charset=utf-8')
    res.set('Content-Disposition', 'inline; filename="habitflow-habits.ics"')
    res.status(200).send(ics)
  } catch (error) {
    next(error)
  }
}

module.exports = {
  rotateCalendarToken,
  revokeCalendarToken,
  getCalendarFeed
}
