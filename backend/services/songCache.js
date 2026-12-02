const store = new Map()
const stats = { hits: 0, misses: 0, sets: 0, invalidations: 0 }

const DEFAULT_TTL_MS = Number(process.env.SONG_CACHE_TTL_MS || 30_000)

function get(key) {
  const item = store.get(key)
  if (!item) {
    stats.misses += 1
    return null
  }
  if (item.expiresAt <= Date.now()) {
    store.delete(key)
    stats.misses += 1
    return null
  }
  stats.hits += 1
  return item.value
}

function set(key, value, ttlMs = DEFAULT_TTL_MS) {
  store.set(key, { value, expiresAt: Date.now() + Math.max(1, ttlMs) })
  stats.sets += 1
}

function delByPrefix(prefix) {
  let removed = 0
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key)
      removed += 1
    }
  }
  if (removed > 0) stats.invalidations += removed
  return removed
}

function clear() {
  const removed = store.size
  store.clear()
  if (removed > 0) stats.invalidations += removed
  return removed
}

function snapshot() {
  const total = stats.hits + stats.misses
  return {
    size: store.size,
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
