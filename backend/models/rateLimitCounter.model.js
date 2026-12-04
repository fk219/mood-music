const mongoose = require('mongoose')

const counterSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, index: true },
    count: { type: Number, required: true, default: 0, min: 0 },
    resetAt: { type: Date, required: true }
  },
  { timestamps: true }
)

counterSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0, name: 'rate_limit_ttl' })

module.exports =
  mongoose.models.RateLimitCounter ||
  mongoose.model('RateLimitCounter', counterSchema)
