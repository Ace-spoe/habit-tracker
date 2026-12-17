const Habit = require('../../models/Habit')
const Completion = require('../../models/Completion')
const { toDateKey } = require('../../domain/dates')
const { computeStreaks } = require('../../domain/streak')
const { evaluateHabitRetention } = require('../../domain/retention')
const {
  SCHEDULE_FREQUENCY_MAP,
  getUserTimeZone,
  getEffectiveSchedule,
  computeTodayFlags,
  formatHabitDto
} = require('./habit-helpers')

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function resolveSortParams(query) {
  const rawSort = query.sort || query.sortBy || 'createdAt'
  const hasMinusPrefix = rawSort.startsWith('-')
  const field = hasMinusPrefix ? rawSort.slice(1) : rawSort
  const explicitOrder = query.order || query.sortOrder
  const defaultOrder = field === 'name' ? 'asc' : 'desc'
  const order = hasMinusPrefix ? 'desc' : (explicitOrder || defaultOrder)
  return { field, order }
}

function compareHabits(a, b, field, order) {
  const direction = order === 'asc' ? 1 : -1
  let cmp

  if (field === 'streak') {
    cmp = a.currentStreak - b.currentStreak
    if (cmp === 0) {
      cmp = a.bestStreak - b.bestStreak
    }
  } else if (field === 'name') {
    cmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  } else {
    cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  }

  if (cmp !== 0) {
    return cmp * direction
  }

  const timeDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  if (timeDiff !== 0) {
    return timeDiff
  }
  return String(b._id).localeCompare(String(a._id))
}

function groupCompletionsByHabitId(completions) {
  const map = new Map()
  for (const completion of completions) {
    const key = String(completion.habitId)
    const list = map.get(key)
    if (list) {
      list.push(completion)
    } else {
      map.set(key, [completion])
    }
  }
  return map
}

const getHabits = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const { page, limit, search, category, archived } = req.query
    const { field, order } = resolveSortParams(req.query)

    const filter = { userId }
    if (search) {
      filter.name = { $regex: escapeRegex(search), $options: 'i' }
    }
    if (category) {
      filter.category = category
    }
    if (archived === 'false') {
      filter.archivedAt = null
    } else if (archived === 'true') {
      filter.archivedAt = { $ne: null }
    }

    const [timeZone, habits] = await Promise.all([
      getUserTimeZone(userId),
      Habit.find(filter).lean()
    ])

    const habitIds = habits.map((habit) => habit._id)
    const completions = habitIds.length > 0
      ? await Completion.find({ userId, habitId: { $in: habitIds } })
          .select('habitId dateKey status')
          .lean()
      : []

    const completionsByHabitId = groupCompletionsByHabitId(completions)
    const now = new Date()

    const enriched = habits.map((habit) => {
      const schedule = getEffectiveSchedule(habit)
      const habitCompletions = completionsByHabitId.get(String(habit._id)) || []
      const computed = computeStreaks({
        schedule,
        completions: habitCompletions,
        now,
        timeZone
      })
      const todayFlags = computeTodayFlags({
        schedule,
        completions: habitCompletions,
        periodProgress: computed.periodProgress,
        now,
        timeZone
      })
      const retention = evaluateHabitRetention({
        habit,
        completions: habitCompletions,
        now,
        timeZone
      })
      return formatHabitDto(habit, computed, todayFlags, retention)
    })

    enriched.sort((a, b) => compareHabits(a, b, field, order))

    const totalItems = enriched.length
    const totalPages = Math.max(1, Math.ceil(totalItems / limit))
    const startIndex = (page - 1) * limit
    const data = enriched.slice(startIndex, startIndex + limit)

    res.json({
      data,
      pagination: {
        currentPage: page,
        totalPages,
        totalItems,
        limit
      }
    })
  } catch (error) {
    next(error)
  }
}

const createHabit = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const { name, schedule, category, icon, color, minVersion, startDate, reminder } = req.body
    const timeZone = await getUserTimeZone(userId)
    const now = new Date()

    const created = await Habit.create({
      userId,
      name,
      frequency: SCHEDULE_FREQUENCY_MAP[schedule.type],
      schedule,
      category,
      icon,
      color,
      minVersion,
      reminder,
      startDate: startDate || toDateKey(now, timeZone)
    })

    const computed = computeStreaks({
      schedule,
      completions: [],
      now,
      timeZone
    })
    const todayFlags = computeTodayFlags({
      schedule,
      completions: [],
      periodProgress: computed.periodProgress,
      now,
      timeZone
    })

    res.status(201).json({
      message: 'Created new habit successfully',
      data: formatHabitDto(created.toObject(), computed, todayFlags)
    })
  } catch (error) {
    next(error)
  }
}

const updateHabit = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const habit = await Habit.findOne({ _id: req.params.id, userId })

    if (!habit) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Habit not found'
        }
      })
    }

    const { name, schedule, category, icon, color, minVersion, startDate, reminder, archived, archivedAt } = req.body

    if (name !== undefined) habit.name = name
    if (schedule !== undefined) {
      habit.schedule = schedule
      habit.frequency = SCHEDULE_FREQUENCY_MAP[schedule.type]
    }
    if (category !== undefined) habit.category = category === null ? undefined : category
    if (icon !== undefined) habit.icon = icon === null ? undefined : icon
    if (color !== undefined) habit.color = color === null ? undefined : color
    if (minVersion !== undefined) habit.minVersion = minVersion === null ? undefined : minVersion
    if (startDate !== undefined) habit.startDate = startDate
    if (reminder !== undefined) habit.reminder = reminder === null ? undefined : reminder
    if (archivedAt !== undefined) {
      habit.archivedAt = archivedAt === null ? null : new Date(archivedAt)
    } else if (archived !== undefined) {
      habit.archivedAt = archived ? (habit.archivedAt || new Date()) : null
    }

    const updated = await habit.save()

    const [timeZone, completions] = await Promise.all([
      getUserTimeZone(userId),
      Completion.find({ userId, habitId: updated._id })
        .select('dateKey status')
        .lean()
    ])

    const updatedObj = updated.toObject()
    const effectiveSchedule = getEffectiveSchedule(updatedObj)
    const now = new Date()
    const computed = computeStreaks({
      schedule: effectiveSchedule,
      completions,
      now,
      timeZone
    })
    const todayFlags = computeTodayFlags({
      schedule: effectiveSchedule,
      completions,
      periodProgress: computed.periodProgress,
      now,
      timeZone
    })

    res.json({
      message: 'Habit updated successfully',
      data: formatHabitDto(updatedObj, computed, todayFlags)
    })
  } catch (error) {
    next(error)
  }
}

const deleteHabit = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const deleted = await Habit.findOneAndDelete({
      _id: req.params.id,
      userId
    })

    if (!deleted) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Habit not found'
        }
      })
    }

    await Completion.deleteMany({ habitId: deleted._id, userId })
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

const restartSmaller = async (req, res, next) => {
  try {
    const { userId } = req.userInfo
    const habit = await Habit.findOne({ _id: req.params.id, userId })

    if (!habit) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Habit not found'
        }
      })
    }

    const timeZone = await getUserTimeZone(userId)
    const now = new Date()
    const todayKey = toDateKey(now, timeZone)

    habit.comebackDismissedDateKey = todayKey

    const { minVersion, name, schedule, dismissOnly } = req.body || {}
    if (!dismissOnly) {
      if (minVersion !== undefined) {
        habit.minVersion = minVersion
      }
      if (name !== undefined) {
        habit.name = name
      } else if (habit.minVersion && habit.minVersion.length >= 2) {
        habit.name = habit.minVersion
      }
      if (schedule !== undefined) {
        habit.schedule = schedule
        habit.frequency = SCHEDULE_FREQUENCY_MAP[schedule.type]
      }
    }

    const updated = await habit.save()
    const completions = await Completion.find({ userId, habitId: updated._id })
      .select('dateKey status')
      .lean()

    const updatedObj = updated.toObject()
    const effectiveSchedule = getEffectiveSchedule(updatedObj)
    const computed = computeStreaks({
      schedule: effectiveSchedule,
      completions,
      now,
      timeZone
    })
    const todayFlags = computeTodayFlags({
      schedule: effectiveSchedule,
      completions,
      periodProgress: computed.periodProgress,
      now,
      timeZone
    })
    const retention = evaluateHabitRetention({
      habit: updatedObj,
      completions,
      now,
      timeZone
    })

    res.status(200).json({
      message: 'Habit updated for a gentle restart',
      data: formatHabitDto(updatedObj, computed, todayFlags, retention)
    })
  } catch (error) {
    next(error)
  }
}

module.exports = {
  getHabits,
  createHabit,
  updateHabit,
  deleteHabit,
  restartSmaller
}
