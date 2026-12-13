const { connectTestDB, clearTestDB, disconnectTestDB } = require('./setup')
const HabitUser = require('../models/User')
const Habit = require('../models/Habit')
const Completion = require('../models/Completion')
const { evaluateHabitRetention } = require('../domain/retention')
const { toDateKey, addDaysToDateKey } = require('../domain/dates')
const { runSeed, parseSeedArgs } = require('../scripts/seed')

beforeAll(async () => {
  await connectTestDB()
})

beforeEach(async () => {
  await clearTestDB()
})

afterAll(async () => {
  await disconnectTestDB()
})

describe('seed script', () => {
  test('parseSeedArgs parses --email, --force, and defaults', () => {
    expect(parseSeedArgs([], {})).toEqual({
      email: 'demo@habitflow.local',
      force: false
    })

    expect(parseSeedArgs([], { DEMO_EMAIL: 'env@habitflow.local' })).toEqual({
      email: 'env@habitflow.local',
      force: false
    })

    expect(
      parseSeedArgs(['--email=cli@habitflow.local', '--force'], { DEMO_EMAIL: 'env@habitflow.local' })
    ).toEqual({
      email: 'cli@habitflow.local',
      force: true
    })

    expect(parseSeedArgs(['--email', 'spaced@habitflow.local'])).toEqual({
      email: 'spaced@habitflow.local',
      force: false
    })
  })

  test('refuses to run when NODE_ENV is production unless force is true', async () => {
    await expect(
      runSeed({
        nodeEnv: 'production',
        force: false,
        logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() }
      })
    ).rejects.toThrow(/production/i)

    expect(await HabitUser.countDocuments()).toBe(0)
    expect(await Habit.countDocuments()).toBe(0)
    expect(await Completion.countDocuments()).toBe(0)
  })

  test('allows running in production when force is true', async () => {
    const fixedNow = new Date('2026-12-13T15:00:00.000Z')
    const result = await runSeed({
      nodeEnv: 'production',
      force: true,
      now: fixedNow,
      logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() }
    })

    expect(result.email).toBe('demo@habitflow.local')
    expect(await HabitUser.countDocuments({ email: 'demo@habitflow.local' })).toBe(1)
  })

  test('creates demo user, 6 varied habits, and 90 days of realistic completions', async () => {
    const fixedNow = new Date('2026-12-13T15:00:00.000Z')
    const result = await runSeed({
      nodeEnv: 'development',
      now: fixedNow,
      logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() }
    })

    expect(result.email).toBe('demo@habitflow.local')
    expect(result.habitsCount).toBe(6)
    expect(result.completionsCount).toBeGreaterThan(100)

    const user = await HabitUser.findOne({ email: 'demo@habitflow.local' }).lean()
    expect(user).toBeTruthy()
    expect(user.timezone).toBe('America/New_York')

    const habits = await Habit.find({ userId: user._id }).lean()
    expect(habits).toHaveLength(6)

    const scheduleTypes = new Set(habits.map((h) => h.schedule?.type))
    expect(scheduleTypes).toEqual(new Set(['daily', 'weekdays', 'timesPerWeek', 'timesPerMonth']))

    expect(habits.some((h) => Boolean(h.minVersion))).toBe(true)
    expect(habits.some((h) => h.archivedAt !== null && h.archivedAt !== undefined)).toBe(true)

    const completions = await Completion.find({ userId: user._id }).lean()
    const statuses = new Set(completions.map((c) => c.status))
    expect(statuses).toEqual(new Set(['done', 'skipped']))
    expect(completions.some((c) => typeof c.note === 'string' && c.note.trim().length > 0)).toBe(true)

    const todayKey = toDateKey(fixedNow, user.timezone)
    const minWindowKey = addDaysToDateKey(todayKey, -89)
    const dateKeys = completions.map((c) => c.dateKey).sort()
    expect(dateKeys[0]).toBe(minWindowKey)
    expect(dateKeys[dateKeys.length - 1] <= todayKey).toBe(true)

    const activeHabits = habits.filter((h) => !h.archivedAt)
    const retentionResults = activeHabits.map((habit) => {
      const habitCompletions = completions.filter((c) => String(c.habitId) === String(habit._id))
      return evaluateHabitRetention({
        habit,
        completions: habitCompletions,
        now: fixedNow,
        timeZone: user.timezone
      })
    })

    expect(retentionResults.some((r) => r.atRisk && r.needsComeback)).toBe(true)
  })

  test('is idempotent across repeated runs', async () => {
    const fixedNow = new Date('2026-12-13T15:00:00.000Z')
    const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn() }

    const first = await runSeed({ nodeEnv: 'development', now: fixedNow, logger })
    const second = await runSeed({ nodeEnv: 'development', now: fixedNow, logger })

    expect(second.habitsCount).toBe(first.habitsCount)
    expect(second.completionsCount).toBe(first.completionsCount)
    expect(await HabitUser.countDocuments({ email: 'demo@habitflow.local' })).toBe(1)
    expect(await Habit.countDocuments()).toBe(first.habitsCount)
    expect(await Completion.countDocuments()).toBe(first.completionsCount)
  })
})
