process.env.MONGOMS_STARTUP_TIMEOUT = '180000'

const assert = require('node:assert/strict')
const { MongoMemoryServer } = require('mongodb-memory-server')
const mongoose = require('mongoose')
const songModel = require('../models/song.model')
const songService = require('../services/song.service')
const songCache = require('../services/songCache')

const songs = [
  ...Array.from({ length: 3 }, (_, index) => ({
    url: `https://example.test/happy-${index}.mp3`,
    title: `Happy ${index}`,
    posterImage: `https://example.test/happy-${index}.jpg`,
    mood: 'happy'
  })),
  ...Array.from({ length: 2 }, (_, index) => ({
    url: `https://example.test/sad-${index}.mp3`,
    title: `Sad ${index}`,
    posterImage: `https://example.test/sad-${index}.jpg`,
    mood: 'sad'
  })),
  ...Array.from({ length: 2 }, (_, index) => ({
    url: `https://example.test/neutral-${index}.mp3`,
    title: `Neutral ${index}`,
    posterImage: `https://example.test/neutral-${index}.jpg`,
    mood: 'neutral'
  }))
]

const cases = [
  { request: 'happy', expectedMood: 'happy', fallbackExpected: false },
  { request: 'sad', expectedMood: 'sad', fallbackExpected: false },
  { request: 'angry', expectedMood: 'neutral', fallbackExpected: true },
  { request: 'surprised', expectedMood: 'neutral', fallbackExpected: true },
  { request: 'not-a-mood', expectedMood: 'neutral', fallbackExpected: false }
]

async function main() {
  const mongod = await MongoMemoryServer.create()
  await mongoose.connect(mongod.getUri('moodmusic_eval'))
  await songModel.insertMany(songs)
  await songCache.clear()

  const results = []
  for (const testCase of cases) {
    const first = await songService.getSongsForMood(testCase.request)
    const second = await songService.getSongsForMood(testCase.request)
    const urls = first.songs.map((song) => song.url)
    const unique = new Set(urls).size === urls.length
    const samePayload = JSON.stringify(first.songs) === JSON.stringify(second.songs)

    assert.equal(first.resolvedMood, testCase.expectedMood)
    assert.equal(first.fallback, testCase.fallbackExpected)
    assert.equal(unique, true)
    assert.equal(samePayload, true)

    results.push({
      request: testCase.request,
      resolvedMood: first.resolvedMood,
      fallback: first.fallback,
      tracks: first.songs.length,
      unique,
      deterministic: samePayload
    })
  }

  const expected = results.filter(
    (row, index) =>
      row.resolvedMood === cases[index].expectedMood &&
      row.fallback === cases[index].fallbackExpected
  ).length
  const direct = results.filter(
    (row) => row.request === row.resolvedMood && !row.fallback
  )
  const fallbacks = results.filter((row) => row.fallback)
  const fallbackCorrect = fallbacks.filter((row) => row.resolvedMood === 'neutral').length

  console.log('MoodMusic queue evaluation')
  console.log(JSON.stringify(results, null, 2))
  console.log('')
  console.log(`Cases: ${results.length}`)
  console.log(`Resolved as expected: ${expected}/${results.length}`)
  console.log(`Catalog moods served directly: ${direct.length}`)
  console.log(`Fallbacks: ${fallbacks.length}, resolved to neutral: ${fallbackCorrect}`)
  console.log(`Duplicate tracks: ${results.filter((row) => !row.unique).length}`)
  console.log(`Non-deterministic queues: ${results.filter((row) => !row.deterministic).length}`)

  await mongoose.disconnect()
  await mongod.stop()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
