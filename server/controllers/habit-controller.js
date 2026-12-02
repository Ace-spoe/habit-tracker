
const Habit = require('../models/Habit')

const ALLOWED_SORT_FIELDS = ['createdAt', 'name', 'streak']
const ALLOWED_FREQUENCIES = ['daily', 'weekly', 'monthly']
const MS_PER_DAY = 86400000

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const getDayIndex = (date) => {
  const d = new Date(date)
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / MS_PER_DAY)
}

const getPeriodIndex = (date, frequency = 'daily') => {
  const d = new Date(date)
  const dayIndex = getDayIndex(d)
  if (frequency === 'weekly') {
    return Math.floor((dayIndex + 3) / 7)
  }
  if (frequency === 'monthly') {
    return d.getFullYear() * 12 + d.getMonth()
  }
  return dayIndex
}

const calculateStreak = (completedDates = [], frequency = 'daily', referenceDate = new Date()) => {
  if (!Array.isArray(completedDates) || completedDates.length === 0) {
    return 0
  }

  const uniquePeriods = Array.from(
    new Set(completedDates.map((d) => getPeriodIndex(d, frequency)))
  ).sort((a, b) => b - a)

  const currentPeriod = getPeriodIndex(referenceDate, frequency)
  const latestPeriod = uniquePeriods[0]

  if (latestPeriod < currentPeriod - 1) {
    return 0
  }

  let streak = 1
  for (let i = 1; i < uniquePeriods.length; i++) {
    if (uniquePeriods[i] === uniquePeriods[i - 1] - 1) {
      streak += 1
    } else {
      break
    }
  }

  return streak
}

const getHabits = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1)
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 5))
    const skip = (page - 1) * limit
    const sortBy = ALLOWED_SORT_FIELDS.includes(req.query.sortBy) ? req.query.sortBy : 'createdAt'
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1

    const { userId } = req.userInfo
    const filter = { userId }
    if (req.query.search) {
      filter.name = {
        $regex: escapeRegex(req.query.search),
        $options: 'i'
      }
    }
    if (req.query.frequency && ALLOWED_FREQUENCIES.includes(req.query.frequency)) {
      filter.frequency = req.query.frequency
    }

    const now = new Date()
    const habits = await Habit.find(filter)
      .sort({ [sortBy]: sortOrder })
      .skip(skip)
      .limit(limit)

    await Promise.all(
      habits.map(async (habit) => {
        const computedStreak = calculateStreak(habit.completedDates, habit.frequency, now)
        if (habit.streak !== computedStreak) {
          habit.streak = computedStreak
          await habit.save()
        }
      })
    )

    const totalCount = await Habit.countDocuments(filter)

    res.json({
      message: habits.length === 0 ? 'No habits found' : 'Filtered habits',
      data: habits,
      pagination: {
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
        totalItems: totalCount
      }
    })
  } catch (error) {
    next(error)
  }
}

const postHabit =  async (req,res,next) => {

  if(!req.body.name || !req.body.frequency){
    return res.status(400).json({ 
      message : 'Please insert the appropriate fields'
    })
  }

  try{
    const { name , frequency } = req.body
    const { userId } = req.userInfo
    const newHabit = await Habit.create({ name,frequency, userId })

    res.status(201).json({
      message : 'Created new Habit successfully!',
      data : newHabit
    })
  }catch(error){
    next(error)
  }

}

const deleteHabit = async (req,res,next) => {

  try {
    const deletedHabit = await Habit.findOneAndDelete({
      _id : req.params.id ,
      userId : req.userInfo.userId
    })
  // findByIdAndDelete only accepts an ID as its first argument, so it can't check ownership at the same time. Use findOneAndDelete instead, which accepts a full filter object.

    if(!deletedHabit){
      return res.status(404).json({
        message : 'Habit not found!'
      })
    }

   res.status(204).end()
    //res.status(204).end('Deleted Successfully!')
    // 204 responses to have no body at all so its better if we leave it without a response or use different status code

  }catch(error){
    next(error)
  }
}

const changeHabit = async(req,res,next) => {
  try{
    const { name , frequency } = req.body
    const habit = await Habit.findOne({
      _id : req.params.id ,
      userId : req.userInfo.userId
    })

    if(!habit){
      return res.status(404).json({
        message : 'Habit not Found'
      })
    }

    if (name !== undefined) habit.name = name
    if (frequency !== undefined) habit.frequency = frequency
    habit.streak = calculateStreak(habit.completedDates, habit.frequency)

    const updatedHabit = await habit.save()

    res.json({
      message : 'updated succesfully',
      data : updatedHabit
    })
  }catch(error){
    next(error)
  }
}

const modifyHabit = async (req, res, next) => {
  try {
    const habitById = await Habit.findOne({
      _id: req.params.id,
      userId: req.userInfo.userId
    })

    if (!habitById) {
      return res.status(404).json({
        message: 'Habit not found!'
      })
    }

    const now = new Date()
    const todayKey = getDayIndex(now)
    const alreadyCompletedToday = habitById.completedDates.some(
      (date) => getDayIndex(date) === todayKey
    )

    if (alreadyCompletedToday) {
      habitById.completedDates = habitById.completedDates.filter(
        (date) => getDayIndex(date) !== todayKey
      )
    } else {
      habitById.completedDates.push(now)
    }

    habitById.streak = calculateStreak(
      habitById.completedDates,
      habitById.frequency,
      now
    )
    const updatedHabit = await habitById.save()

    res.json({
      message: alreadyCompletedToday ? 'Completion undone' : 'Updated successfully!',
      completed: !alreadyCompletedToday,
      data: updatedHabit
    })
  } catch (error) {
    next(error)
  }
}

module.exports = {
    getHabits,
    postHabit,
    deleteHabit,
    changeHabit,
    modifyHabit
}