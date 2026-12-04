const songModel = require('../models/song.model')
const songCache = require('./songCache')
const { MOODS, normalizeMood } = require('../utils/mood')

const CACHE_TTL_MS = Number(process.env.SONG_CACHE_TTL_MS || 30_000)

const moodCacheKey = (mood) => `songs:mood:${mood}`
const LIBRARY_CACHE_KEY = 'songs:library'

async function getSongsForMood(requestedMood, { bypassCache = false } = {}) {
  const mood = normalizeMood(requestedMood) || 'neutral'
  const key = moodCacheKey(mood)

  if (!bypassCache) {
    const cached = await songCache.get(key)
    if (cached) return { ...cached, cacheHit: true }
  }

  let songs = await songModel.find({ mood }).lean()
  let resolvedMood = mood
  let fallback = false

  if (songs.length === 0 && mood !== 'neutral') {
    songs = await songModel.find({ mood: 'neutral' }).lean()
    if (songs.length > 0) {
      resolvedMood = 'neutral'
      fallback = true
    }
  }

  const payload = { requestedMood: mood, resolvedMood, fallback, songs }
  if (!bypassCache) await songCache.set(key, payload, CACHE_TTL_MS)
  return { ...payload, cacheHit: false }
}

async function getLibrary({ bypassCache = false } = {}) {
  if (!bypassCache) {
    const cached = await songCache.get(LIBRARY_CACHE_KEY)
    if (cached) return { ...cached, cacheHit: true }
  }

  const songs = await songModel
    .find({})
    .select('url title posterImage mood')
    .lean()

  const library = Object.fromEntries(MOODS.map((mood) => [mood, []]))
  songs.forEach((song) => {
    const mood = normalizeMood(song.mood) || 'neutral'
    library[mood].push({ ...song, mood })
  })

  const payload = { total: songs.length, library }
  if (!bypassCache) await songCache.set(LIBRARY_CACHE_KEY, payload, CACHE_TTL_MS)
  return { ...payload, cacheHit: false }
}

function invalidateSongCache() {
  return songCache.delByPrefix('songs:')
}

module.exports = { getSongsForMood, getLibrary, invalidateSongCache }
