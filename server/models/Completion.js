const mongoose = require('mongoose')

const completionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'HabitUser',
    required: true
  },
  habitId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Habit',
    required: true
  },
  dateKey: {
    type: String,
    required: true,
    match: /^\d{4}-\d{2}-\d{2}$/
  },
  status: {
    type: String,
    enum: ['done', 'skipped'],
    default: 'done'
  },
  note: {
    type: String,
    maxlength: 500,
    trim: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
})

completionSchema.index({ habitId: 1, dateKey: 1 }, { unique: true })
completionSchema.index({ userId: 1, dateKey: 1 })

module.exports = mongoose.model('Completion', completionSchema)
