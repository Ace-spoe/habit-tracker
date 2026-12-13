const crypto = require('node:crypto')
const Habit = require('../../models/Habit')
const HabitUser = require('../../models/User')
const Completion = require('../../models/Completion')
const PushSubscription = require('../../models/PushSubscription')
const { evaluateReminder, evaluateGentlePush } = require('../../domain/reminders')
const { evaluateHabitRetention } = require('../../domain/retention')
const { toDateKey, addDaysToDateKey } = require('../../domain/dates')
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

async function runGentlePushPass({ now, deadSubIds }) {
  const allSubs = await PushSubscription.find({}).lean()
  if (allSubs.length === 0) {
    return { gentleSent: 0, failed: 0, removedSubscriptions: 0 }
  }

  const subsByUserId = groupByKey(
    allSubs.filter((s) => !deadSubIds.has(String(s._id))),
    (s) => String(s.userId)
  )
  const subUserIds = [...subsByUserId.keys()]
  if (subUserIds.length === 0) {
    return { gentleSent: 0, failed: 0, removedSubscriptions: 0 }
  }

  const users = await HabitUser.find({
    _id: { $in: subUserIds },
    'reminderSettings.gentlePushEnabled': { $ne: false },
    'reminderSettings.pausedAll': { $ne: true }
  })
    .select('timezone reminderSettings')
    .lean()

  const eligibleUsers = []
  let earliestDateKey = null

  for (const user of users) {
    const timeZone = typeof user.timezone === 'string' && user.timezone.trim() !== ''
      ? user.timezone.trim()
      : 'UTC'
    const evalResult = evaluateGentlePush({
      reminderSettings: user.reminderSettings,
      now,
      timeZone
    })
    if (!evalResult.eligible) {
      continue
    }
    const minKey = addDaysToDateKey(evalResult.dateKey, -35)
    if (earliestDateKey === null || minKey < earliestDateKey) {
      earliestDateKey = minKey
    }
    eligibleUsers.push({ user, timeZone, dateKey: evalResult.dateKey })
  }

  if (eligibleUsers.length === 0) {
    return { gentleSent: 0, failed: 0, removedSubscriptions: 0 }
  }

  const eligibleUserIds = eligibleUsers.map((u) => u.user._id)
  const [habits, completions] = await Promise.all([
    Habit.find({ userId: { $in: eligibleUserIds }, archivedAt: null }).lean(),
    Completion.find({
      userId: { $in: eligibleUserIds },
      dateKey: { $gte: earliestDateKey }
    })
      .select('userId habitId dateKey status')
      .lean()
  ])

  const habitsByUserId = groupByKey(habits, (h) => String(h.userId))
  const completionsByHabitId = groupByKey(completions, (c) => String(c.habitId))

  let gentleSent = 0
  let failed = 0
  let removedSubscriptions = 0

  for (const { user, timeZone, dateKey } of eligibleUsers) {
    const userHabits = habitsByUserId.get(String(user._id)) || []
    if (userHabits.length === 0) continue

    let comebackCandidate = null
    let atRiskCandidate = null

    for (const habit of userHabits) {
      const habitCompletions = completionsByHabitId.get(String(habit._id)) || []
      const retention = evaluateHabitRetention({
        habit,
        completions: habitCompletions,
        now,
        timeZone
      })
      if (retention.needsComeback && !comebackCandidate) {
        comebackCandidate = habit
        break
      }
      if (retention.atRisk && !atRiskCandidate) {
        atRiskCandidate = habit
      }
    }

    const targetHabit = comebackCandidate || atRiskCandidate
    if (!targetHabit) continue

    const userSubs = (subsByUserId.get(String(user._id)) || []).filter(
      (sub) => !deadSubIds.has(String(sub._id))
    )
    if (userSubs.length === 0) continue

    const payload = JSON.stringify({
      type: 'gentle_retention',
      habitId: String(targetHabit._id),
      habitName: targetHabit.name,
      minVersion: targetHabit.minVersion || null,
      title: 'A gentle check-in',
      body: targetHabit.minVersion
        ? `Whenever you're ready, "${targetHabit.name}" can be as small as "${targetHabit.minVersion}".`
        : `Whenever you're ready, "${targetHabit.name}" is waiting—one small step is plenty.`,
      timeZone,
      dateKey: dateKey || toDateKey(now, timeZone)
    })

    let deliveredAny = false
    for (const sub of userSubs) {
      try {
        await pushService.sendNotification(
          { endpoint: sub.endpoint, keys: sub.keys },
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
      await HabitUser.updateOne(
        { _id: user._id },
        { $set: { 'reminderSettings.lastGentlePushDateKey': dateKey } }
      )
      gentleSent += 1
    }
  }

  return { gentleSent, failed, removedSubscriptions }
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

    const deadSubIds = new Set()

    if (habits.length === 0) {
      const gentle = await runGentlePushPass({ now, deadSubIds })
      return res.status(200).json({
        processed: 0,
        sent: 0,
        gentleSent: gentle.gentleSent,
        skipped: 0,
        failed: gentle.failed,
        removedSubscriptions: gentle.removedSubscriptions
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
      const gentle = await runGentlePushPass({ now, deadSubIds })
      return res.status(200).json({
        processed: habits.length,
        sent: 0,
        gentleSent: gentle.gentleSent,
        skipped,
        failed: gentle.failed,
        removedSubscriptions: gentle.removedSubscriptions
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

    const gentle = await runGentlePushPass({ now, deadSubIds })

    res.status(200).json({
      processed: habits.length,
      sent,
      gentleSent: gentle.gentleSent,
      skipped,
      failed: failed + gentle.failed,
      removedSubscriptions: removedSubscriptions + gentle.removedSubscriptions
    })
  } catch (err) {
    next(err)
  }
}

module.exports = {
  runReminders,
  isValidCronSecret
}
