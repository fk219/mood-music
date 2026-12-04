const RateLimitCounter = require('../models/rateLimitCounter.model')

/**
 * express-rate-limit store backed by MongoDB. A single-node demo can use the
 * default memory store; this one keeps counters shared when more than one API
 * instance is running. If Mongo is unavailable it falls back to a local map so
 * a database blip does not disable rate limiting entirely.
 */
class MongoRateLimitStore {
  constructor() {
    this.windowMs = 60 * 1000
    this.prefix = 'rl:'
    this.local = new Map()
  }

  init(options) {
    this.windowMs = options.windowMs
    this.prefix = options.prefix || 'rl:'
  }

  localIncrement(key) {
    const now = Date.now()
    const record = this.local.get(key)
    if (!record || record.resetAt <= now) {
      const next = { count: 1, resetAt: now + this.windowMs }
      this.local.set(key, next)
      return { totalHits: next.count, resetTime: new Date(next.resetAt) }
    }
    record.count += 1
    return { totalHits: record.count, resetTime: new Date(record.resetAt) }
  }

  async increment(key) {
    const storeKey = `${this.prefix}${key}`
    const now = new Date()
    const resetAt = new Date(now.getTime() + this.windowMs)

    try {
      const raw = await RateLimitCounter.collection.findOneAndUpdate(
        { key: storeKey, resetAt: { $gt: now } },
        { $inc: { count: 1 } },
        { returnDocument: 'after' }
      )
      const row = raw?.value ?? raw

      if (row?.count) {
        return {
          totalHits: row.count,
          resetTime: row.resetAt
        }
      }

      try {
        await RateLimitCounter.collection.insertOne({
          key: storeKey,
          count: 1,
          resetAt,
          createdAt: now,
          updatedAt: now
        })
        return { totalHits: 1, resetTime: resetAt }
      } catch (error) {
        if (error?.code !== 11000) throw error
        const retry = await RateLimitCounter.collection.findOneAndUpdate(
          { key: storeKey },
          { $inc: { count: 1 } },
          { returnDocument: 'after' }
        )
        const retryRow = retry?.value ?? retry
        return retryRow?.count
          ? { totalHits: retryRow.count, resetTime: retryRow.resetAt }
          : this.localIncrement(storeKey)
      }
    } catch {
      return this.localIncrement(storeKey)
    }
  }

  async decrement(key) {
    const storeKey = `${this.prefix}${key}`
    try {
      await RateLimitCounter.collection.updateOne(
        { key: storeKey, count: { $gt: 0 } },
        { $inc: { count: -1 } }
      )
    } catch {
      const record = this.local.get(storeKey)
      if (record && record.count > 0) record.count -= 1
    }
  }

  async resetKey(key) {
    const storeKey = `${this.prefix}${key}`
    this.local.delete(storeKey)
    try {
      await RateLimitCounter.collection.deleteOne({ key: storeKey })
    } catch {
      // Local fallback is already cleared.
    }
  }
}

module.exports = MongoRateLimitStore
