const path = require('node:path')
const mongoose = require('mongoose')
const Habit = require('../models/Habit')
const HabitUser = require('../models/User')
const Completion = require('../models/Completion')
const { toDateKey } = require('../domain/dates')

const FREQUENCY_SCHEDULE_MAP = {
  daily: { type: 'daily' },
  weekly: { type: 'timesPerWeek', target: 1 },
  monthly: { type: 'timesPerMonth', target: 1 }
}

/**
 * Migrate legacy Habit.completedDates and Habit.frequency into Completion rows
 * and Habit.schedule / Habit.startDate. Safe to re-run (idempotent).
 */
async function runMigration({ dryRun = false, logger = console } = {}) {
  const habits = await Habit.find({}).lean()
  const userIds = [
    ...new Set(
      habits
        .map((h) => h.userId)
        .filter((id) => id && mongoose.Types.ObjectId.isValid(id))
        .map((id) => String(id))
    )
  ]
  const users = userIds.length > 0
    ? await HabitUser.find({ _id: { $in: userIds } }).select('timezone').lean()
    : []

  const timezoneByUserId = new Map(
    users.map((u) => [
      String(u._id),
      typeof u.timezone === 'string' && u.timezone.trim() !== '' ? u.timezone.trim() : null
    ])
  )

  const ambiguousDays = []
  const completionOps = []
  const habitOps = []
  const errors = []

  let habitsToUpdate = 0
  let completionsPlanned = 0

  for (const habit of habits) {
    if (!habit.userId || !mongoose.Types.ObjectId.isValid(habit.userId)) {
      ambiguousDays.push({
        habitId: habit._id,
        reason: 'missing_or_invalid_user_id'
      })
      continue
    }
    const userKey = String(habit.userId)
    let timeZone = timezoneByUserId.get(userKey)
    if (!timeZone) {
      timeZone = 'UTC'
      ambiguousDays.push({
        habitId: habit._id,
        userId: habit.userId,
        reason: 'missing_timezone',
        timezoneUsed: 'UTC'
      })
    }

    const updateSet = {}
    if (!habit.schedule || !habit.schedule.type) {
      updateSet.schedule = FREQUENCY_SCHEDULE_MAP[habit.frequency] || { type: 'daily' }
    }
    if (!habit.startDate) {
      const originDate = habit.createdAt || new Date()
      updateSet.startDate = toDateKey(originDate, timeZone)
    }

    if (Object.keys(updateSet).length > 0) {
      habitsToUpdate += 1
      habitOps.push({
        updateOne: {
          filter: { _id: habit._id },
          update: { $set: updateSet }
        }
      })
    }

    const seenDateKeys = new Map()
    const duplicateEntries = new Map()

    for (const completedAt of habit.completedDates || []) {
      const dateKey = toDateKey(completedAt, timeZone)
      if (seenDateKeys.has(dateKey)) {
        const entry = duplicateEntries.get(dateKey) || {
          habitId: habit._id,
          userId: habit.userId,
          dateKey,
          reason: 'duplicate_date_key',
          count: 1
        }
        entry.count += 1
        duplicateEntries.set(dateKey, entry)
      } else {
        seenDateKeys.set(dateKey, completedAt)
      }
    }

    for (const dup of duplicateEntries.values()) {
      ambiguousDays.push(dup)
    }

    for (const [dateKey, completedAt] of seenDateKeys.entries()) {
      completionsPlanned += 1
      completionOps.push({
        updateOne: {
          filter: { habitId: habit._id, dateKey },
          update: {
            $setOnInsert: {
              userId: habit.userId,
              habitId: habit._id,
              dateKey,
              status: 'done',
              createdAt: completedAt
            }
          },
          upsert: true
        }
      })
    }
  }

  let completionsInserted = 0
  let habitsUpdated = 0

  if (!dryRun) {
    if (completionOps.length > 0) {
      const compRes = await Completion.bulkWrite(completionOps, { ordered: false })
      completionsInserted = compRes.upsertedCount || 0
    }
    if (habitOps.length > 0) {
      const habitRes = await Habit.bulkWrite(habitOps, { ordered: false })
      habitsUpdated = habitRes.modifiedCount || 0
    }
  }

  const summary = {
    dryRun: Boolean(dryRun),
    habitsScanned: habits.length,
    habitsToUpdate,
    habitsUpdated,
    completionsPlanned,
    completionsInserted,
    ambiguousDays,
    errors
  }

  if (logger && typeof logger.log === 'function') {
    logger.log(
      `[migrate:completions] dryRun=${summary.dryRun} habitsScanned=${summary.habitsScanned} habitsToUpdate=${summary.habitsToUpdate} habitsUpdated=${summary.habitsUpdated} completionsPlanned=${summary.completionsPlanned} completionsInserted=${summary.completionsInserted} ambiguousDays=${summary.ambiguousDays.length}`
    )
    if (ambiguousDays.length > 0) {
      logger.warn('[migrate:completions] Ambiguous entries detected:', JSON.stringify(ambiguousDays))
    }
  }

  return summary
}

async function main() {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') })
  if (process.env.USE_CUSTOM_DNS === 'true') {
    const dns = require('node:dns')
    dns.setServers(['1.1.1.1', '8.8.8.8'])
  }
  const dryRun = process.argv.includes('--dry-run')

  if (!process.env.MONGO_URI) {
    console.error('[migrate:completions] MONGO_URI is not configured')
    process.exit(1)
  }

  try {
    await mongoose.connect(process.env.MONGO_URI)
    await runMigration({ dryRun })
  } catch (err) {
    console.error('[migrate:completions] Migration failed:', err.message)
    process.exitCode = 1
  } finally {
    await mongoose.connection.close()
  }
}

if (require.main === module) {
  main()
}

module.exports = {
  runMigration,
  FREQUENCY_SCHEDULE_MAP
}
