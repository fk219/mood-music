const SongCache = require('../models/songCache.model')

const stats = { hits: 0, misses: 0, sets: 0, invalidations: 0 }
const DEFAULT_TTL_MS = Number(process.env.SONG_CACHE_TTL_MS || 30_000)

async function get(key) {
  const row = await SongCache.findOne({
    key,
    expiresAt: { $gt: new Date() }
  }).lean()

  if (!row) {
    stats.misses += 1
    return null
  }

  stats.hits += 1
  return row.value
}

async function set(key, value, ttlMs = DEFAULT_TTL_MS) {
  const expiresAt = new Date(Date.now() + Math.max(1, ttlMs))
  await SongCache.updateOne(
    { key },
    { $set: { value, expiresAt } },
    { upsert: true }
  )
  stats.sets += 1
}

async function delByPrefix(prefix) {
  const escaped = String(prefix).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const result = await SongCache.deleteMany({ key: { $regex: `^${escaped}` } })
  stats.invalidations += result.deletedCount || 0
  return result.deletedCount || 0
}

async function clear() {
  const result = await SongCache.deleteMany({})
  stats.invalidations += result.deletedCount || 0
  return result.deletedCount || 0
}

async function snapshot() {
  const size = await SongCache.countDocuments({ expiresAt: { $gt: new Date() } })
  const total = stats.hits + stats.misses
  return {
    store: 'mongodb',
    size,
    hits: stats.hits,
    misses: stats.misses,
    sets: stats.sets,
    invalidations: stats.invalidations,
    hitRate: total ? Number((stats.hits / total).toFixed(4)) : 0,
    ttlMs: DEFAULT_TTL_MS
  }
}

function resetStats() {
  stats.hits = 0
  stats.misses = 0
  stats.sets = 0
  stats.invalidations = 0
}

module.exports = { get, set, delByPrefix, clear, snapshot, resetStats }
