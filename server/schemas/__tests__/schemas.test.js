const { registerSchema, loginSchema } = require('../auth.schema')
const {
  getHabitsSchema,
  createHabitSchema,
  updateHabitSchema,
  habitIdParamSchema
} = require('../habit.schema')
const { changePasswordSchema } = require('../user.schema')
const {
  createHabitV1Schema,
  updateHabitV1Schema,
  getAllCompletionsRangeV1Schema,
  statsOverviewV1Schema
} = require('../v1.schema')

describe('Zod request schemas', () => {
  describe('auth.schema', () => {
    test('registerSchema accepts valid payload and normalizes email', () => {
      const result = registerSchema.body.safeParse({
        username: '  alice  ',
        email: '  ALICE@Example.com ',
        password: 'Password123!'
      })
      expect(result.success).toBe(true)
      expect(result.data.username).toBe('alice')
      expect(result.data.email).toBe('alice@example.com')
    })

    test('registerSchema rejects weak password and non-string password', () => {
      expect(
        registerSchema.body.safeParse({
          username: 'alice',
          email: 'alice@example.com',
          password: '1234567'
        }).success
      ).toBe(false)

      expect(
        registerSchema.body.safeParse({
          username: 'alice',
          email: 'alice@example.com',
          password: { $ne: '' }
        }).success
      ).toBe(false)
    })

    test('loginSchema rejects non-string password and invalid email', () => {
      expect(
        loginSchema.body.safeParse({
          email: 'not-an-email',
          password: 'Password123!'
        }).success
      ).toBe(false)

      expect(
        loginSchema.body.safeParse({
          email: 'alice@example.com',
          password: { $ne: '' }
        }).success
      ).toBe(false)
    })
  })

  describe('habit.schema', () => {
    const validId = '507f1f77bcf86cd799439011'

    test('createHabitSchema validates name and frequency', () => {
      expect(
        createHabitSchema.body.safeParse({ name: 'Read', frequency: 'daily' }).success
      ).toBe(true)

      expect(
        createHabitSchema.body.safeParse({ name: 'A', frequency: 'daily' }).success
      ).toBe(false)

      expect(
        createHabitSchema.body.safeParse({ name: 'Read', frequency: 'yearly' }).success
      ).toBe(false)
    })

    test('updateHabitSchema requires valid ObjectId and at least one updatable field', () => {
      expect(habitIdParamSchema.params.safeParse({ id: validId }).success).toBe(true)
      expect(habitIdParamSchema.params.safeParse({ id: 'bad-id' }).success).toBe(false)

      expect(updateHabitSchema.body.safeParse({ name: 'New Name' }).success).toBe(true)
      expect(updateHabitSchema.body.safeParse({}).success).toBe(false)
    })

    test('getHabitsSchema coerces page and limit and validates enums', () => {
      const parsed = getHabitsSchema.query.safeParse({
        page: '2',
        limit: '10',
        sortBy: 'name',
        sortOrder: 'asc',
        frequency: 'weekly'
      })
      expect(parsed.success).toBe(true)
      expect(parsed.data.page).toBe(2)
      expect(parsed.data.limit).toBe(10)

      expect(
        getHabitsSchema.query.safeParse({ limit: '500' }).success
      ).toBe(false)
    })
  })

  describe('user.schema', () => {
    test('changePasswordSchema requires oldPassword and min-8 newPassword', () => {
      expect(
        changePasswordSchema.body.safeParse({
          oldPassword: 'oldPassword1',
          newPassword: 'newPassword123'
        }).success
      ).toBe(true)

      expect(
        changePasswordSchema.body.safeParse({
          oldPassword: 'oldPassword1',
          newPassword: 'short'
        }).success
      ).toBe(false)
    })
  })

  describe('v1.schema & stats.schema', () => {
    test('createHabitV1Schema and updateHabitV1Schema support optional icon (max 40)', () => {
      const created = createHabitV1Schema.body.safeParse({
        name: 'Read',
        schedule: { type: 'daily' },
        icon: '  book-open  '
      })
      expect(created.success).toBe(true)
      expect(created.data.icon).toBe('book-open')

      expect(
        createHabitV1Schema.body.safeParse({
          name: 'Read',
          schedule: { type: 'daily' },
          icon: 'a'.repeat(41)
        }).success
      ).toBe(false)

      const cleared = updateHabitV1Schema.body.safeParse({ icon: null })
      expect(cleared.success).toBe(true)
      expect(cleared.data.icon).toBeNull()
    })

    test('getAllCompletionsRangeV1Schema validates from, to, order, and max 93-day window', () => {
      expect(
        getAllCompletionsRangeV1Schema.query.safeParse({
          from: '2026-01-01',
          to: '2026-04-03'
        }).success
      ).toBe(true)

      expect(
        getAllCompletionsRangeV1Schema.query.safeParse({
          from: '2026-01-01',
          to: '2026-04-04'
        }).success
      ).toBe(false)

      expect(
        getAllCompletionsRangeV1Schema.query.safeParse({
          from: '2026-04-10',
          to: '2026-04-01'
        }).success
      ).toBe(false)

      expect(
        getAllCompletionsRangeV1Schema.query.safeParse({
          from: '2026-04-01'
        }).success
      ).toBe(false)

      expect(
        getAllCompletionsRangeV1Schema.query.safeParse({
          from: '2026-02-30',
          to: '2026-03-01'
        }).success
      ).toBe(false)

      expect(
        getAllCompletionsRangeV1Schema.query.safeParse({
          from: 'bad',
          to: '2026-03-01'
        }).success
      ).toBe(false)

      expect(
        getAllCompletionsRangeV1Schema.query.safeParse({
          from: '2026-03-01',
          to: '2026-02-30'
        }).success
      ).toBe(false)
    })

    test('statsOverviewV1Schema accepts range 1|7|30|90 and optional dateKey', () => {
      const parsed = statsOverviewV1Schema.query.safeParse({
        range: '1',
        dateKey: '2026-12-17'
      })
      expect(parsed.success).toBe(true)
      expect(parsed.data).toEqual({ range: 1, dateKey: '2026-12-17' })

      expect(
        statsOverviewV1Schema.query.safeParse({ range: '1', dateKey: '2026-02-30' }).success
      ).toBe(false)
    })
  })
})
