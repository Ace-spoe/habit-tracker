const crypto = require('node:crypto')
const Habit = require('../../models/Habit')
const HabitUser = require('../../models/User')
const Completion = require('../../models/Completion')
const PushSubscription = require('../../models/PushSubscription')
const { evaluateReminder } = require('../../domain/reminders')
const pushService = require('../../services/push')

function extractCronSecret(req) {
  const headerSecret = req.get('x-cron-secret')
  if (typeof headerSecret === 'string' && headerSecret.length > 0) {
    return headerSecret
  }
  const authHeader = req.get('authorization')
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim()
  }
  return null
}

function isValidCronSecret(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string' || expected.length === 0) {
    return false
  }
  const a = Buffer.from(provided, 'utf8')
  const b = Buffer.from(expected, 'utf8')
  if (a.length !== b.length) {
    return false
  }
  return crypto.timingSafeEqual(a, b)
}

function groupByKey(items, keyFn) {
  const map = new Map()
  for (const item of items) {
    const key = keyFn(item)
    const list = map.get(key)
    if (list) {
      list.push(item)
    } else {
      map.set(key, [item])
    }
  }
  return map
}

const runReminders = async (req, res, next) => {
  try {
    const expectedSecret = process.env.CRON_SECRET
    const providedSecret = extractCronSecret(req)

    if (!providedSecret) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Missing cron secret'
        }
      })
    }

    if (!isValidCronSecret(providedSecret, expectedSecret)) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'Invalid cron secret'
        }
      })
    }

    const now = new Date()
    const habits = await Habit.find({
      'reminder.enabled': true,
      archivedAt: null
    }).lean()

    if (habits.length === 0) {
      return res.status(200).json({
        processed: 0,
        sent: 0,
        skipped: 0,
        failed: 0,
        removedSubscriptions: 0
      })
    }

    const userIds = [...new Set(habits.map((h) => String(h.userId)))]
    const [users, subscriptions] = await Promise.all([
      HabitUser.find({ _id: { $in: userIds } })
        .select('timezone reminderSettings')
        .lean(),
      PushSubscription.find({ userId: { $in: userIds } }).lean()
    ])

    const usersById = new Map(users.map((u) => [String(u._id), u]))
    const subsByUserId = groupByKey(subscriptions, (s) => String(s.userId))

    const dueCandidates = []
    let skipped = 0

    for (const habit of habits) {
      const user = usersById.get(String(habit.userId))
      if (!user) {
        skipped += 1
        continue
      }

      const timeZone = typeof user.timezone === 'string' && user.timezone.trim() !== ''
        ? user.timezone.trim()
        : 'UTC'

      const evaluation = evaluateReminder({
        reminder: habit.reminder,
        reminderSettings: user.reminderSettings,
        now,
        timeZone
      })

      if (!evaluation.due) {
        skipped += 1
        continue
      }

      dueCandidates.push({
        habit,
        timeZone,
        dateKey: evaluation.dateKey
      })
    }

    if (dueCandidates.length === 0) {
      return res.status(200).json({
        processed: habits.length,
        sent: 0,
        skipped,
        failed: 0,
        removedSubscriptions: 0
      })
    }

    const candidateHabitIds = dueCandidates.map((c) => c.habit._id)
    const candidateDateKeys = [...new Set(dueCandidates.map((c) => c.dateKey))]
    const completions = await Completion.find({
      habitId: { $in: candidateHabitIds },
      dateKey: { $in: candidateDateKeys },
      status: { $in: ['done', 'skipped'] }
    })
      .select('habitId dateKey')
      .lean()

    const completedSet = new Set(
      completions.map((c) => `${String(c.habitId)}:${c.dateKey}`)
    )

    let sent = 0
    let failed = 0
    let removedSubscriptions = 0
    const deadSubIds = new Set()

    for (const candidate of dueCandidates) {
      const { habit, timeZone, dateKey } = candidate
      if (completedSet.has(`${String(habit._id)}:${dateKey}`)) {
        skipped += 1
        continue
      }

      const userSubs = (subsByUserId.get(String(habit.userId)) || []).filter(
        (sub) => !deadSubIds.has(String(sub._id))
      )

      if (userSubs.length === 0) {
        skipped += 1
        continue
      }

      const payload = JSON.stringify({
        habitId: String(habit._id),
        habitName: habit.name,
        minVersion: habit.minVersion || null,
        timeZone,
        dateKey
      })

      let deliveredAny = false
      for (const sub of userSubs) {
        try {
          await pushService.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: sub.keys
            },
            payload
          )
          deliveredAny = true
        } catch (err) {
          failed += 1
          if (err && (err.statusCode === 404 || err.statusCode === 410)) {
            deadSubIds.add(String(sub._id))
            await PushSubscription.deleteOne({ _id: sub._id })
            removedSubscriptions += 1
          }
        }
      }

      if (deliveredAny) {
        await Habit.updateOne(
          { _id: habit._id },
          {
            $set: {
              'reminder.lastSentAt': now,
              'reminder.lastSentDateKey': dateKey
            }
          }
        )
        sent += 1
      }
    }

    res.status(200).json({
      processed: habits.length,
      sent,
      skipped,
      failed,
      removedSubscriptions
    })
  } catch (err) {
    next(err)
  }
}

module.exports = {
  runReminders,
  isValidCronSecret
}
