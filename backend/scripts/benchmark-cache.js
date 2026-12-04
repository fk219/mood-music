process.env.MONGOMS_STARTUP_TIMEOUT = '180000'

const { MongoMemoryServer } = require('mongodb-memory-server')
const mongoose = require('mongoose')
const songModel = require('../models/song.model')
const songService = require('../services/song.service')
const songCache = require('../services/songCache')

const ITERATIONS = 500
const MOODS = ['neutral', 'happy', 'sad', 'angry', 'surprised']

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  return sorted[index]
}

async function timeCalls(fn) {
  const samples = []
  for (let index = 0; index < ITERATIONS; index += 1) {
    const mood = MOODS[index % MOODS.length]
    const start = process.hrtime.bigint()
    await fn(mood)
    samples.push(Number(process.hrtime.bigint() - start) / 1e6)
  }
  return {
    p50: Number(percentile(samples, 50).toFixed(3)),
    p95: Number(percentile(samples, 95).toFixed(3)),
    mean: Number((samples.reduce((sum, value) => sum + value, 0) / samples.length).toFixed(3))
  }
}

async function main() {
  const mongod = await MongoMemoryServer.create()
  await mongoose.connect(mongod.getUri('moodmusic_bench'))

  const songs = []
  for (const mood of MOODS) {
    for (let index = 0; index < 100; index += 1) {
      songs.push({
        url: `https://example.test/${mood}-${index}.mp3`,
        title: `${mood} track ${index}`,
        posterImage: `https://example.test/${mood}-${index}.jpg`,
        mood
      })
    }
  }
  await songModel.insertMany(songs)

  await songCache.clear()
  songCache.resetStats()

  for (const mood of MOODS) {
    await songService.getSongsForMood(mood)
  }
  songCache.resetStats()

  const database = await timeCalls((mood) =>
    songService.getSongsForMood(mood, { bypassCache: true })
  )
  const cached = await timeCalls((mood) => songService.getSongsForMood(mood))

  const speedup = database.p50 / Math.max(cached.p50, 0.000001)

  console.log('MoodMusic song-query cache benchmark')
  console.log(`Songs: ${songs.length} (${MOODS.length} moods, 100 each)`)
  console.log(`Calls per mode: ${ITERATIONS} (rotating moods)`)
  console.log('')
  console.log('mode                 p50 ms   p95 ms   mean ms')
  console.log(
    `MongoDB (bypass)     ${String(database.p50).padStart(6)}   ${String(database.p95).padStart(6)}   ${String(database.mean).padStart(6)}`
  )
  console.log(
    `Mongo TTL cache      ${String(cached.p50).padStart(6)}   ${String(cached.p95).padStart(6)}   ${String(cached.mean).padStart(6)}`
  )
  console.log('')
  console.log(`p50 speedup: ${speedup.toFixed(1)}x`)
  console.log(`Cache stats: ${JSON.stringify(await songCache.snapshot())}`)

  await mongoose.disconnect()
  await mongod.stop()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
