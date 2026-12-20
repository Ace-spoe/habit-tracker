const aiService = require('../../services/ai')
const { getUserTimeZone } = require('./habit-helpers')

const getStatus = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const timeZone = await getUserTimeZone(userId)
    const status = await aiService.getStatus({ userId, timeZone, now: new Date() })
    res.status(200).json(status)
  } catch (error) {
    next(error)
  }
}

const weeklyNarrative = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const timeZone = await getUserTimeZone(userId)
    const result = await aiService.generateWeeklyNarrative({
      userId,
      timeZone,
      now: new Date(),
      reqLogger: req.log
    })
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

const command = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const { prompt, history } = req.body
    const timeZone = await getUserTimeZone(userId)
    const result = await aiService.runCommand({
      userId,
      prompt,
      history,
      timeZone,
      now: new Date(),
      reqLogger: req.log
    })
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

const suggestSizing = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const { name, schedule } = req.body
    const timeZone = await getUserTimeZone(userId)
    const result = await aiService.suggestSizing({
      userId,
      name,
      schedule,
      timeZone,
      now: new Date(),
      reqLogger: req.log
    })
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

module.exports = {
  getStatus,
  weeklyNarrative,
  command,
  suggestSizing
}
