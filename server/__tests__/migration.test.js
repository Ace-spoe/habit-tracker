process.env.NODE_ENV = 'test'

const mongoose = require('mongoose')
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./setup')
const HabitUser = require('../models/User')
const Habit = require('../models/Habit')
const Completion = require('../models/Completion')
const { runMigration } = require('../scripts/migrate-completions')

describe('T-05 Data model and completions migration', () => {
  beforeAll(async () => {
    await connectTestDB()
    await Completion.init()
  })

  afterEach(async () => {
    await clearTestDB()
  })

  afterAll(async () => {
    await disconnectTestDB()
  })

  test('Completion model enforces unique (habitId, dateKey) index', async () => {
    const userId = new mongoose.Types.ObjectId()
    const habitId = new mongoose.Types.ObjectId()

    await Completion.create({
      userId,
      habitId,
      dateKey: '2026-03-10',
      status: 'done',
      note: 'First check-in'
    })

    await expect(
      Completion.create({
        userId,
        habitId,
        dateKey: '2026-03-10',
        status: 'skipped'
      })
    ).rejects.toMatchObject({ code: 11000 })
  })

  test('--dry-run leaves Completion count at 0 and Habit.schedule unchanged while reporting planned counts and ambiguous days', async () => {
    const user = await HabitUser.create({
      username: 'dryuser',
      email: 'dry@example.com',
      password: 'hashedpassword123',
      timezone: 'America/New_York'
    })
    // Simulate a legacy user document missing timezone
    await HabitUser.collection.updateOne(
      { _id: user._id },
      { $unset: { timezone: '' } }
    )

    const habit = await Habit.create({
      userId: user._id,
      name: 'Morning Run',
      frequency: 'daily',
      completedDates: [
        new Date('2026-03-01T10:00:00.000Z'),
        new Date('2026-03-01T20:00:00.000Z'),
        new Date('2026-03-02T10:00:00.000Z')
      ]
    })

    const summary = await runMigration({ dryRun: true })

    expect(summary.dryRun).toBe(true)
    expect(summary.habitsScanned).toBe(1)
    expect(summary.habitsToUpdate).toBe(1)
    expect(summary.completionsPlanned).toBe(2)
    expect(summary.completionsInserted).toBe(0)
    expect(summary.ambiguousDays.length).toBeGreaterThanOrEqual(2)
    expect(summary.ambiguousDays.some((a) => a.reason === 'missing_timezone')).toBe(true)
    expect(
      summary.ambiguousDays.some(
        (a) => a.reason === 'duplicate_date_key' && a.dateKey === '2026-03-01'
      )
    ).toBe(true)

    const completionCount = await Completion.countDocuments()
    expect(completionCount).toBe(0)

    const unchangedHabit = await Habit.findById(habit._id).lean()
    expect(unchangedHabit.schedule).toBeUndefined()
    expect(unchangedHabit.startDate).toBeUndefined()
  })

  test('real migration creates Completion rows in user.timezone, maps frequencies, sets startDate, and logs ambiguous days', async () => {
    // 2026-03-10T03:00:00.000Z is 2026-03-09 23:00 EDT in America/New_York
    // 2026-03-10T14:00:00.000Z is 2026-03-10 10:00 EDT in America/New_York
    const nyUser = await HabitUser.create({
      username: 'nyuser',
      email: 'ny@example.com',
      password: 'hashedpassword123',
      timezone: 'America/New_York'
    })

    const legacyUser = await HabitUser.create({
      username: 'legacyuser',
      email: 'legacy@example.com',
      password: 'hashedpassword123'
    })
    await HabitUser.collection.updateOne(
      { _id: legacyUser._id },
      { $unset: { timezone: '' } }
    )

    const dailyHabit = await Habit.create({
      userId: nyUser._id,
      name: 'Read',
      frequency: 'daily',
      completedDates: [
        new Date('2026-03-10T03:00:00.000Z'), // 2026-03-09 in NY
        new Date('2026-03-10T14:00:00.000Z'), // 2026-03-10 in NY
        new Date('2026-03-10T22:00:00.000Z')  // 2026-03-10 in NY (duplicate local day)
      ],
      createdAt: new Date('2026-03-01T02:00:00.000Z') // 2026-02-28 in NY
    })

    const weeklyHabit = await Habit.create({
      userId: nyUser._id,
      name: 'Gym',
      frequency: 'weekly',
      completedDates: [new Date('2026-03-05T15:00:00.000Z')],
      createdAt: new Date('2026-03-02T15:00:00.000Z')
    })

    const monthlyHabit = await Habit.create({
      userId: legacyUser._id,
      name: 'Budget Review',
      frequency: 'monthly',
      completedDates: [new Date('2026-03-15T12:00:00.000Z')],
      createdAt: new Date('2026-03-01T12:00:00.000Z')
    })

    const summary = await runMigration({ dryRun: false })

    expect(summary.dryRun).toBe(false)
    expect(summary.habitsScanned).toBe(3)
    expect(summary.habitsUpdated).toBe(3)
    expect(summary.completionsPlanned).toBe(4)
    expect(summary.completionsInserted).toBe(4)
    expect(summary.errors).toHaveLength(0)

    expect(
      summary.ambiguousDays.some(
        (a) =>
          a.reason === 'duplicate_date_key' &&
          String(a.habitId) === String(dailyHabit._id) &&
          a.dateKey === '2026-03-10'
      )
    ).toBe(true)
    expect(
      summary.ambiguousDays.some(
        (a) =>
          a.reason === 'missing_timezone' &&
          String(a.habitId) === String(monthlyHabit._id)
      )
    ).toBe(true)

    const dailyCompletions = await Completion.find({ habitId: dailyHabit._id })
      .sort({ dateKey: 1 })
      .lean()
    expect(dailyCompletions.map((c) => c.dateKey)).toEqual(['2026-03-09', '2026-03-10'])
    expect(dailyCompletions[0].status).toBe('done')

    const updatedDaily = await Habit.findById(dailyHabit._id).lean()
    expect(updatedDaily.schedule).toEqual({ type: 'daily' })
    expect(updatedDaily.startDate).toBe('2026-02-28')

    const updatedWeekly = await Habit.findById(weeklyHabit._id).lean()
    expect(updatedWeekly.schedule).toEqual({ type: 'timesPerWeek', target: 1 })
    expect(updatedWeekly.startDate).toBe('2026-03-02')

    const updatedMonthly = await Habit.findById(monthlyHabit._id).lean()
    expect(updatedMonthly.schedule).toEqual({ type: 'timesPerMonth', target: 1 })
    expect(updatedMonthly.startDate).toBe('2026-03-01')

    const monthlyCompletions = await Completion.find({ habitId: monthlyHabit._id }).lean()
    expect(monthlyCompletions.map((c) => c.dateKey)).toEqual(['2026-03-15'])
  })

  test('second real migration run is 100% idempotent (0 new completions, 0 errors)', async () => {
    const user = await HabitUser.create({
      username: 'idemuser',
      email: 'idem@example.com',
      password: 'hashedpassword123',
      timezone: 'UTC'
    })

    await Habit.create({
      userId: user._id,
      name: 'Meditate',
      frequency: 'daily',
      completedDates: [
        new Date('2026-03-01T08:00:00.000Z'),
        new Date('2026-03-02T08:00:00.000Z')
      ]
    })

    const first = await runMigration({ dryRun: false })
    expect(first.completionsInserted).toBe(2)
    expect(first.habitsUpdated).toBe(1)
    expect(first.errors).toHaveLength(0)

    const second = await runMigration({ dryRun: false })
    expect(second.completionsInserted).toBe(0)
    expect(second.habitsUpdated).toBe(0)
    expect(second.errors).toHaveLength(0)

    const total = await Completion.countDocuments()
    expect(total).toBe(2)
  })
})
