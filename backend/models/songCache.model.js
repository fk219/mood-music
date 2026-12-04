const mongoose = require('mongoose')

const songCacheSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, index: true },
    value: { type: mongoose.Schema.Types.Mixed, required: true },
    expiresAt: { type: Date, required: true }
  },
  { timestamps: true }
)

songCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'song_cache_ttl' })

module.exports =
  mongoose.models.SongCache || mongoose.model('SongCache', songCacheSchema)
