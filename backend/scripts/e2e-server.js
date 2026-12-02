process.env.NODE_ENV = 'test'
process.env.PORT = process.env.E2E_PORT || '3100'
process.env.JWT_SECRET = process.env.JWT_SECRET || 'moodmusic-e2e-secret-32-characters'
process.env.CORS_ORIGINS = 'http://localhost:5173'
process.env.IMAGEKIT_PRIVATE_KEY = 'e2e-imagekit-key'
process.env.MONGOMS_STARTUP_TIMEOUT = '180000'

const { MongoMemoryServer } = require('mongodb-memory-server')
const mongoose = require('mongoose')

const MOODS = ['neutral', 'happy', 'sad', 'angry', 'surprised']
const LABELS = {
  neutral: 'Neutral Room',
  happy: 'Happy Room',
  sad: 'Sad Room',
  angry: 'Angry Room',
  surprised: 'Surprised Room'
}

async function start() {
  const mongod = await MongoMemoryServer.create()
  await mongoose.connect(mongod.getUri('moodmusic_e2e'))

  const songModel = require('../models/song.model')
  const app = require('../src/app')

  const base = `http://localhost:${process.env.PORT}`
  const songs = MOODS.flatMap((mood) =>
    [1, 2].map((number) => ({
      url: `${base}/demo/silence.mp3`,
      title: `${LABELS[mood]} ${number}`,
      posterImage: `${base}/demo/cover.svg`,
      mood
    }))
  )
  await songModel.insertMany(songs)

  const server = app.listen(Number(process.env.PORT), () => {
    console.log(`E2E MoodMusic API listening on ${base}`)
  })

  const shutdown = async () => {
    server.close()
    await mongoose.disconnect().catch(() => undefined)
    await mongod.stop().catch(() => undefined)
    process.exit(0)
  }

  process.on('SIGTERM', () => void shutdown())
  process.on('SIGINT', () => void shutdown())
}

start().catch((error) => {
  console.error(error)
  process.exit(1)
})
