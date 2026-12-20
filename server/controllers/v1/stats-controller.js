const Habit = require('../../models/Habit')
const Completion = require('../../models/Completion')
const { computeOverviewStats } = require('../../domain/overview')
const { computeWeeklyReview } = require('../../domain/weeklyReview')
const { toDateKey } = require('../../domain/dates')
const { getUserTimeZone } = require('./habit-helpers')

const getOverview = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const { range, dateKey } = req.query
    const now = new Date()

    const [timeZone, habits] = await Promise.all([
      getUserTimeZone(userId),
      Habit.find({ userId, archivedAt: null })
        .select('_id name schedule frequency minVersion startDate')
        .lean()
    ])

    const todayKey = toDateKey(now, timeZone)
    const endKey = dateKey || todayKey
    const habitIds = habits.map((h) => h._id)

    const completions =
      habitIds.length > 0
        ? await Completion.find({
            userId,
            habitId: { $in: habitIds },
            dateKey: { $lte: endKey }
          })
            .select('habitId dateKey status')
            .lean()
        : []

    const overview = computeOverviewStats({
      habits,
      completions,
      allCompletions: completions,
      range,
      now,
      timeZone,
      endDateKey: dateKey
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
