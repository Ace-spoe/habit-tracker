const PushSubscription = require('../../models/PushSubscription')

const subscribe = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const { endpoint, keys, userAgent } = req.body

    const subscription = await PushSubscription.findOneAndUpdate(
      { endpoint },
      {
        userId,
        endpoint,
        keys,
        ...(userAgent !== undefined ? { userAgent } : {})
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean()

    res.status(200).json({
      success: true,
      data: subscription
    })
  } catch (err) {
    next(err)
  }
}

const unsubscribe = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const { endpoint } = req.body

    const deleted = await PushSubscription.findOneAndDelete({
      endpoint,
      userId
    })

    if (!deleted) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Push subscription not found'
        }
      })
    }

    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

module.exports = {
  subscribe,
  unsubscribe
}
