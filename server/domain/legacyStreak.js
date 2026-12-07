const MS_PER_DAY = 86400000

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

module.exports = {
  getDayIndex,
  getPeriodIndex,
  calculateStreak
}
