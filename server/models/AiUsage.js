const mongoose = require('mongoose')

const aiUsageSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'HabitUser',
    required: true
  },
  dateKey: {
    type: String,
    required: true,
    trim: true
  },
  requestCount: {
    type: Number,
    default: 0,
    min: 0
  },
  promptTokens: {
    type: Number,
    default: 0,
    min: 0
  },
  candidatesTokens: {
    type: Number,
    default: 0,
    min: 0
  },
  totalTokens: {
    type: Number,
    default: 0,
    min: 0
  }
}, { timestamps: true })

aiUsageSchema.index({ userId: 1, dateKey: 1 }, { unique: true })

module.exports = mongoose.model('AiUsage', aiUsageSchema)
