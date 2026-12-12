const HabitUser = require('../../models/User')
const Habit = require('../../models/Habit')
const Completion = require('../../models/Completion')
const cloudinary = require('../../config/cloudinary')
const { getCookieOptions } = require('../auth-controller')

function escapeCsvCell(value) {
  if (value === null || value === undefined) {
    return ''
  }
  const str = String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function buildCsvExport(habits, completions) {
  const headers = [
    'habitId',
    'habitName',
    'category',
    'color',
    'scheduleType',
    'minVersion',
    'archivedAt',
    'dateKey',
    'status',
    'note',
    'completionCreatedAt'
  ]

  const habitById = new Map(habits.map((h) => [String(h._id), h]))
  const habitsWithCompletions = new Set()
  const rows = [headers.join(',')]

  const formatRow = (habit, completion) => {
    const scheduleType = habit?.schedule?.type || habit?.frequency || ''
    return [
      habit?._id ? String(habit._id) : String(completion?.habitId || ''),
      habit?.name || '',
      habit?.category || '',
      habit?.color || '',
      scheduleType,
      habit?.minVersion || '',
      habit?.archivedAt ? new Date(habit.archivedAt).toISOString() : '',
      completion?.dateKey || '',
      completion?.status || '',
      completion?.note || '',
      completion?.createdAt ? new Date(completion.createdAt).toISOString() : ''
    ]
      .map(escapeCsvCell)
      .join(',')
  }

  for (const completion of completions) {
    const hid = String(completion.habitId)
    habitsWithCompletions.add(hid)
    rows.push(formatRow(habitById.get(hid), completion))
  }

  for (const habit of habits) {
    if (!habitsWithCompletions.has(String(habit._id))) {
      rows.push(formatRow(habit, null))
    }
  }

  return rows.join('\n')
}

const exportMe = async (req, res, next) => {
  try {
    const userId = req.userInfo.userId
    const format = req.query.format || 'json'

    const [user, habits, completions] = await Promise.all([
      HabitUser.findById(userId)
        .select('-password -resetPasswordTokenHash -resetPasswordExpiresAt')
        .lean(),
      Habit.find({ userId }).sort({ createdAt: 1 }).lean(),
      Completion.find({ userId }).sort({ dateKey: 1, createdAt: 1 }).lean()
    ])

    if (!user) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'User not found'
        }
      })
    }

    if (format === 'csv') {
      const csv = buildCsvExport(habits, completions)
      res.setHeader('Content-Type', 'text/csv; charset=utf-8')
      res.setHeader('Content-Disposition', 'attachment; filename="habitflow-export.csv"')
      return res.status(200).send(csv)
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Content-Disposition', 'attachment; filename="habitflow-export.json"')
    return res.status(200).json({
      exportedAt: new Date().toISOString(),
      user,
      habits,
      completions
    })
  } catch (err) {
    next(err)
  }
}

const deleteMe = async (req, res, next) => {
  try {
    const userId = req.userInfo.userId
    const user = await HabitUser.findById(userId)

    if (!user) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'User not found'
        }
      })
    }

    await Completion.deleteMany({ userId })
    await Habit.deleteMany({ userId })

    const publicId = user.profilePicture?.public_id
    if (publicId) {
      await cloudinary.uploader.destroy(publicId)
    }

    await HabitUser.deleteOne({ _id: userId })

    res.clearCookie('token', getCookieOptions())
    return res.status(200).json({
      success: true,
      message: 'Account deleted successfully'
    })
  } catch (err) {
    next(err)
  }
}

module.exports = {
  exportMe,
  deleteMe
}
