const mongoose = require('mongoose')

const scheduleSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['daily', 'weekdays', 'timesPerWeek', 'timesPerMonth']
  },
  days: {
    type: [Number],
    default: undefined
  },
  target: {
    type: Number,
    min: 1,
    max: 31
  }
}, { _id: false })

const reminderSchema = new mongoose.Schema({
  enabled: {
    type: Boolean,
    default: false
  },
  time: {
    type: String,
    trim: true
  },
  weekdays: {
    type: [Number],
    default: undefined
  },
  lastSentAt: {
    type: Date
  },
  lastSentDateKey: {
    type: String,
    trim: true
  }
}, { _id: false })

const habitSchema = new mongoose.Schema({
  name: {
    type: String,
    minlength: 2,
    required: true
  },
  frequency: {
    type: String,
    enum: ['daily', 'weekly', 'monthly'],
    required: true
  },
  schedule: {
    type: scheduleSchema,
    default: undefined
  },
  category: {
    type: String,
    trim: true
  },
  icon: {
    type: String,
    trim: true,
    maxlength: 40
  },
  color: {
    type: String,
    trim: true
  },
  minVersion: {
    type: String,
    trim: true,
    maxlength: 120
  },
  comebackDismissedDateKey: {
    type: String,
    trim: true
  },
  reminder: {
    type: reminderSchema,
    default: undefined
  },
  startDate: {
    type: String,
    trim: true
  },
  archivedAt: {
    type: Date,
    default: null
  },
  streak: {
    type: Number,
    default: 0,
    min: 0
  },
  completedDates: {
    type: [Date],
    default: []
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'HabitUser',
    required: true
  }
}, { timestamps: true })

habitSchema.index({ userId: 1, createdAt: -1 })
habitSchema.index({ userId: 1, archivedAt: 1 })

module.exports = mongoose.model('Habit', habitSchema)