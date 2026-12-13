const path = require('node:path')
const bcrypt = require('bcryptjs')
const mongoose = require('mongoose')
const HabitUser = require('../models/User')
const Habit = require('../models/Habit')
const Completion = require('../models/Completion')
const { toDateKey, addDaysToDateKey, getIsoWeekday } = require('../domain/dates')

const DEFAULT_DEMO_EMAIL = 'demo@habitflow.local'
const DEFAULT_DEMO_PASSWORD = 'DemoPassword123!'
const DEFAULT_TIMEZONE = 'America/New_York'

function parseSeedArgs(argv = process.argv.slice(2), env = process.env) {
  let email = env.DEMO_EMAIL || DEFAULT_DEMO_EMAIL
  let force = false

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--force') {
      force = true
    } else if (arg.startsWith('--email=')) {
      const value = arg.slice('--email='.length).trim()
      if (value) email = value.toLowerCase()
    } else if (arg === '--email' && argv[i + 1]) {
      const value = String(argv[i + 1]).trim()
      if (value) email = value.toLowerCase()
      i += 1
    }
  }

  return {
    email: String(email).trim().toLowerCase(),
    force
  }
}

function deriveUsername(email) {
  const localPart = email.split('@')[0] || 'demo'
  const sanitized = localPart.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30)
  return sanitized.length >= 2 ? sanitized : `demo_${sanitized}`
}

function buildDemoHabits(userId, startDate, now) {
  const archivedAt = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)

  return [
    {
      key: 'walk',
      doc: {
        userId,
        name: 'Morning Walk',
        frequency: 'daily',
        schedule: { type: 'daily' },
        category: 'Health',
        color: '#10b981',
        minVersion: '5-minute walk around the block',
        startDate,
        reminder: { enabled: true, time: '07:30' }
      }
    },
    {
      key: 'deepWork',
      doc: {
        userId,
        name: 'Deep Work Block',
        frequency: 'weekly',
        schedule: { type: 'weekdays', days: [1, 2, 3, 4, 5] },
        category: 'Focus',
        color: '#3b82f6',
        minVersion: '15 minutes of distraction-free planning',
        startDate,
        reminder: { enabled: true, time: '09:00', weekdays: [1, 2, 3, 4, 5] }
      }
    },
    {
      key: 'strength',
      doc: {
        userId,
        name: 'Strength Training',
        frequency: 'weekly',
        schedule: { type: 'timesPerWeek', target: 3 },
        category: 'Fitness',
        color: '#f59e0b',
        minVersion: '10 push-ups and 15 squats',
        startDate
      }
    },
    {
      key: 'read',
      doc: {
        userId,
        name: 'Read 20 Pages',
        frequency: 'daily',
        schedule: { type: 'daily' },
        category: 'Learning',
        color: '#8b5cf6',
        minVersion: 'Read 2 pages before bed',
        startDate
      }
    },
    {
      key: 'budget',
      doc: {
        userId,
        name: 'Monthly Budget Review',
        frequency: 'monthly',
        schedule: { type: 'timesPerMonth', target: 2 },
        category: 'Finance',
        color: '#ec4899',
        minVersion: 'Check top 3 spending categories',
        startDate
      }
    },
    {
      key: 'curfew',
      doc: {
        userId,
        name: 'Evening Screen Curfew',
        frequency: 'daily',
        schedule: { type: 'daily' },
        category: 'Sleep',
        color: '#64748b',
        minVersion: 'Phone on charger 15 min before sleep',
        startDate,
        archivedAt
      }
    }
  ]
}

const WALK_NOTES = [
  'Crisp morning air, felt energized.',
  'Did the 5-minute minimum loop in the rain.',
  'Listened to a podcast along the park trail.',
  'Quick stretch afterward.'
]

const DEEP_WORK_NOTES = [
  'Cleared the main API refactor.',
  'Finished design review with zero Slack interruptions.',
  'Used the 15-minute minimum to outline tomorrow.'
]

function buildNinetyDayCompletions({ userId, habitByKey, todayKey }) {
  const completions = []

  for (let offset = 89; offset >= 0; offset -= 1) {
    const dateKey = addDaysToDateKey(todayKey, -offset)
    const weekday = getIsoWeekday(dateKey)
    const dayOfMonth = Number(dateKey.slice(8, 10))

    // 1. Morning Walk (daily): steady ~85% done, occasional skipped rest day, active today
    if (offset === 89 || offset === 0) {
      completions.push({
        userId,
        habitId: habitByKey.walk._id,
        dateKey,
        status: 'done',
        note: offset === 89 ? 'Day 1 of 90-day habit reset.' : 'Morning loop complete.'
      })
    } else if (offset % 13 === 0) {
      completions.push({
        userId,
        habitId: habitByKey.walk._id,
        dateKey,
        status: 'skipped',
        note: 'Rest / travel day — kept streak neutral.'
      })
    } else if (offset % 9 !== 0) {
      completions.push({
        userId,
        habitId: habitByKey.walk._id,
        dateKey,
        status: 'done',
        note: offset % 7 === 0 ? WALK_NOTES[offset % WALK_NOTES.length] : undefined
      })
    }

    // 2. Deep Work Block (Mon-Fri): high weekday consistency
    if (weekday <= 5 && offset > 0) {
      if (offset % 19 === 0) {
        completions.push({
          userId,
          habitId: habitByKey.deepWork._id,
          dateKey,
          status: 'skipped',
          note: 'All-day offsite.'
        })
      } else if (offset % 8 !== 0) {
        completions.push({
          userId,
          habitId: habitByKey.deepWork._id,
          dateKey,
          status: 'done',
          note: offset % 10 === 0 ? DEEP_WORK_NOTES[offset % DEEP_WORK_NOTES.length] : undefined
        })
      }
    }

    // 3. Strength Training (3x/week: Mon, Wed, Sat)
    if (weekday === 1 || weekday === 3 || weekday === 6) {
      if (offset % 14 === 0) {
        completions.push({
          userId,
          habitId: habitByKey.strength._id,
          dateKey,
          status: 'skipped',
          note: 'Sore knee, took an extra recovery day.'
        })
      } else {
        completions.push({
          userId,
          habitId: habitByKey.strength._id,
          dateKey,
          status: 'done',
          note: weekday === 6 ? 'Full body circuit.' : undefined
        })
      }
    }

    // 4. Read 20 Pages (daily): strong for days 89..6, missed last 5 days (5..1) & not done today -> at-risk + comeback
    if (offset >= 6) {
      if (offset % 11 === 0) {
        completions.push({
          userId,
          habitId: habitByKey.read._id,
          dateKey,
          status: 'skipped',
          note: 'Late evening flight.'
        })
      } else {
        completions.push({
          userId,
          habitId: habitByKey.read._id,
          dateKey,
          status: 'done',
          note: offset === 6 ? 'Finished chapter 8 before a busy week.' : undefined
        })
      }
    }

    // 5. Monthly Budget Review (2x/month: 1st and 15th)
    if (dayOfMonth === 1 || dayOfMonth === 15) {
      completions.push({
        userId,
        habitId: habitByKey.budget._id,
        dateKey,
        status: 'done',
        note: dayOfMonth === 1 ? 'Monthly reconciliation.' : 'Mid-month check-in.'
      })
    }

    // 6. Evening Screen Curfew (archived 14 days ago): history only up to offset 15
    if (offset >= 15 && offset % 3 !== 0) {
      completions.push({
        userId,
        habitId: habitByKey.curfew._id,
        dateKey,
        status: 'done'
      })
    }
  }

  return completions
}

async function runSeed({
  email = DEFAULT_DEMO_EMAIL,
  password = DEFAULT_DEMO_PASSWORD,
  timeZone = DEFAULT_TIMEZONE,
  force = false,
  nodeEnv = process.env.NODE_ENV,
  now = new Date(),
  logger = console
} = {}) {
  if (nodeEnv === 'production' && !force) {
    throw new Error(
      'Refusing to run seed in NODE_ENV=production without --force. Never seed production data unintentionally.'
    )
  }

  const normalizedEmail = String(email).trim().toLowerCase()
  const todayKey = toDateKey(now, timeZone)
  const startDate = addDaysToDateKey(todayKey, -89)

  let user = await HabitUser.findOne({ email: normalizedEmail })
  if (!user) {
    const salt = await bcrypt.genSalt(12)
    const hashedPassword = await bcrypt.hash(password, salt)
    user = await HabitUser.create({
      username: deriveUsername(normalizedEmail),
      email: normalizedEmail,
      password: hashedPassword,
      timezone: timeZone,
      reminderSettings: {
        pausedAll: false,
        gentlePushEnabled: true,
        quietHours: {
          enabled: true,
          start: '22:00',
          end: '07:00'
        }
      },
      weeklyDigestEnabled: true
    })
  } else {
    user.timezone = timeZone
    user.reminderSettings = {
      pausedAll: false,
      gentlePushEnabled: true,
      quietHours: {
        enabled: true,
        start: '22:00',
        end: '07:00'
      }
    }
    user.weeklyDigestEnabled = true
    await user.save()
  }

  // Idempotent reset of demo user's habits & completions
  await Completion.deleteMany({ userId: user._id })
  await Habit.deleteMany({ userId: user._id })

  const habitSpecs = buildDemoHabits(user._id, startDate, now)
  const createdHabits = await Habit.insertMany(habitSpecs.map((h) => h.doc))

  const habitByKey = {}
  habitSpecs.forEach((spec, idx) => {
    habitByKey[spec.key] = createdHabits[idx]
  })

  const completionDocs = buildNinetyDayCompletions({
    userId: user._id,
    habitByKey,
    todayKey
  })

  await Completion.insertMany(completionDocs)

  logger.info(
    `Seeded ${normalizedEmail}: ${createdHabits.length} habits, ${completionDocs.length} completions (${startDate}..${todayKey})`
  )

  return {
    email: normalizedEmail,
    userId: String(user._id),
    habitsCount: createdHabits.length,
    completionsCount: completionDocs.length,
    startDate,
    todayKey
  }
}

async function main() {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') })

  if (process.env.USE_CUSTOM_DNS === 'true') {
    const dns = require('node:dns')
    dns.setServers(['1.1.1.1', '8.8.8.8'])
  }

  const { email, force } = parseSeedArgs(process.argv.slice(2), process.env)

  if (process.env.NODE_ENV === 'production' && !force) {
    console.error('Refusing to run seed in NODE_ENV=production without --force.')
    process.exit(1)
  }

  const mongoUri = process.env.MONGO_URI
  if (!mongoUri) {
    console.error('MONGO_URI is required to run the seed script.')
    process.exit(1)
  }

  await mongoose.connect(mongoUri)
  try {
    await runSeed({
      email,
      force,
      nodeEnv: process.env.NODE_ENV
    })
  } finally {
    await mongoose.connection.close()
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err.message || err)
    process.exit(1)
  })
}

module.exports = {
  DEFAULT_DEMO_EMAIL,
  DEFAULT_DEMO_PASSWORD,
  DEFAULT_TIMEZONE,
  parseSeedArgs,
  runSeed
}
