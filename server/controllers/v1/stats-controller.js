const Habit = require('../../models/Habit')
const Completion = require('../../models/Completion')
const { computeOverviewStats } = require('../../domain/overview')
const { computeWeeklyReview } = require('../../domain/weeklyReview')
const { toDateKey, addDaysToDateKey } = require('../../domain/dates')
const { getUserTimeZone } = require('./habit-helpers')

const getOverview = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const { range } = req.query
    const now = new Date()

    const [timeZone, habits] = await Promise.all([
      getUserTimeZone(userId),
      Habit.find({ userId, archivedAt: null })
        .select('_id name schedule frequency minVersion startDate')
        .lean()
    ])

    const todayKey = toDateKey(now, timeZone)
    const startKey = addDaysToDateKey(todayKey, -(range - 1))
    const habitIds = habits.map((h) => h._id)

    const completions =
      habitIds.length > 0
        ? await Completion.find({
            userId,
            habitId: { $in: habitIds },
            dateKey: { $gte: startKey, $lte: todayKey }
          })
            .select('habitId dateKey status')
            .lean()
        : []

    const overview = computeOverviewStats({
      habits,
      completions,
      range,
      now,
      timeZone
    })

    res.status(200).json(overview)
  } catch (error) {
    next(error)
  }
}

const getWeeklyReview = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const now = new Date()

    const [timeZone, habits] = await Promise.all([
      getUserTimeZone(userId),
      Habit.find({ userId, archivedAt: null })
        .select('_id name schedule frequency minVersion startDate archivedAt')
        .lean()
    ])

    const habitIds = habits.map((h) => h._id)
    const completions =
      habitIds.length > 0
        ? await Completion.find({
            userId,
            habitId: { $in: habitIds }
          })
            .select('habitId dateKey status')
            .lean()
        : []

    const review = computeWeeklyReview({
      habits,
      completions,
      now,
      timeZone
    })

    res.status(200).json(review)
  } catch (error) {
    next(error)
  }
}

module.exports = {
  getOverview,
  getWeeklyReview
}
