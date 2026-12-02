const { after, before, beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'moodmusic-test-secret';
process.env.IMAGEKIT_PRIVATE_KEY = 'test-imagekit-key';
process.env.MONGOMS_STARTUP_TIMEOUT = '120000';

const app = require('../src/app');
const songModel = require('../models/song.model');
const songCache = require('../services/songCache');

let mongod;

before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri('moodmusic_test'));
});

beforeEach(() => {
  songCache.clear();
});

after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

test('health endpoint reports a live API and database', async () => {
  const res = await request(app).get('/health');

  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.database, 'connected');
});

test('registration validates its inputs', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ username: 'alice' });

  assert.equal(res.status, 400);
});

test('register, login, session and private mood flow work end to end', async () => {
  const agent = request.agent(app);

  const register = await agent
    .post('/api/auth/register')
    .send({
      username: 'alice',
      email: 'alice@example.com',
      password: 'strongpass123',
    });

  assert.equal(register.status, 201);
  assert.equal(register.body.user.username, 'alice');

  const duplicate = await agent
    .post('/api/auth/register')
    .send({
      username: 'alice',
      email: 'alice@example.com',
      password: 'strongpass123',
    });

  assert.equal(duplicate.status, 400);

  const wrongPassword = await agent
    .post('/api/auth/login')
    .send({ email: 'alice@example.com', password: 'wrong-password' });

  assert.equal(wrongPassword.status, 401);

  const login = await agent
    .post('/api/auth/login')
    .send({ email: 'alice@example.com', password: 'strongpass123' });

  assert.equal(login.status, 200);

  const me = await agent.get('/api/auth/get-me');

  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, 'alice@example.com');

  const mood = await agent
    .post('/api/mood')
    .send({ mood: 'happy', source: 'manual' });

  assert.equal(mood.status, 201);
  assert.equal(mood.body.recorded, true);

  const summary = await agent.get('/api/mood/summary');

  assert.equal(summary.status, 200);
  assert.ok(Array.isArray(summary.body.days));
});

test('private routes reject guests', async () => {
  const res = await request(app).get('/api/mood/summary');

  assert.equal(res.status, 401);
});

test('one-click demo login creates a session', async () => {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/demo');

  assert.equal(res.status, 200);
  assert.ok(res.body.user);
});

test('song and library endpoints are public', async () => {
  const song = await request(app).get('/api/song?mood=neutral');
  assert.equal(song.status, 200);
  assert.equal(song.body.requestedMood, 'neutral');

  const library = await request(app).get('/api/song/library');
  assert.equal(library.status, 200);
  assert.equal(typeof library.body.library, 'object');
});

test('song queries use the cache and fall back to neutral', async () => {
  await songModel.create([
    {
      url: 'https://example.test/cache-happy.mp3',
      title: 'Cache Happy',
      posterImage: 'https://example.test/cache-happy.jpg',
      mood: 'happy'
    },
    {
      url: 'https://example.test/cache-neutral.mp3',
      title: 'Cache Neutral',
      posterImage: 'https://example.test/cache-neutral.jpg',
      mood: 'neutral'
    }
  ]);

  const first = await request(app).get('/api/song?mood=happy');
  const second = await request(app).get('/api/song?mood=happy');
  const fallback = await request(app).get('/api/song?mood=angry');

  assert.equal(first.status, 200);
  assert.equal(first.body.cacheHit, false);
  assert.equal(second.body.cacheHit, true);
  assert.equal(second.body.song.length, 1);
  assert.equal(fallback.body.resolvedMood, 'neutral');
  assert.equal(fallback.body.fallback, true);
  assert.ok(fallback.body.song.length >= 1);
});

test('library groups real tracks by mood', async () => {
  const res = await request(app).get('/api/song/library');

  assert.equal(res.status, 200);
  assert.ok(res.body.total >= 2);
  assert.ok(res.body.library.happy.some((song) => song.title === 'Cache Happy'));
  assert.ok(res.body.library.neutral.some((song) => song.title === 'Cache Neutral'));
});

test('camera check-ins are throttled, manual check-ins are not, and history is private', async () => {
  const agent = request.agent(app);
  const name = `journal${Date.now()}`;

  const register = await agent.post('/api/auth/register').send({
    username: name,
    email: `${name}@example.com`,
    password: 'strongpass123'
  });
  assert.equal(register.status, 201);

  const cameraFirst = await agent
    .post('/api/mood')
    .send({ mood: 'Happy ??', source: 'camera' });
  const cameraSecond = await agent
    .post('/api/mood')
    .send({ mood: 'Sad', source: 'camera' });
  const manual = await agent
    .post('/api/mood')
    .send({ mood: 'sad', source: 'manual' });

  assert.equal(cameraFirst.status, 201);
  assert.equal(cameraFirst.body.recorded, true);
  assert.equal(cameraSecond.status, 200);
  assert.equal(cameraSecond.body.recorded, false);
  assert.equal(manual.status, 201);
  assert.equal(manual.body.recorded, true);

  const summary = await agent.get('/api/mood/summary');
  assert.equal(summary.status, 200);
  assert.equal(summary.body.total, 2);
  assert.equal(summary.body.counts.happy, 1);
  assert.equal(summary.body.counts.sad, 1);
  assert.equal(summary.body.days.length, 7);
  assert.equal(summary.body.entries.length, 2);

  const cleared = await agent.delete('/api/mood');
  assert.equal(cleared.status, 200);
  assert.equal(cleared.body.deletedCount, 2);

  const afterClear = await agent.get('/api/mood/summary');
  assert.equal(afterClear.body.total, 0);
});

test('invalid mood writes are rejected', async () => {
  const agent = request.agent(app);
  const name = `invalid${Date.now()}`;
  await agent.post('/api/auth/register').send({
    username: name,
    email: `${name}@example.com`,
    password: 'strongpass123'
  });

  const badMood = await agent.post('/api/mood').send({ mood: 'sleepy', source: 'manual' });
  const badSource = await agent.post('/api/mood').send({ mood: 'happy', source: 'guess' });

  assert.equal(badMood.status, 400);
  assert.equal(badSource.status, 400);
});

test('logout blacklists the session cookie', async () => {
  const agent = request.agent(app);
  const name = `logout${Date.now()}`;

  await agent.post('/api/auth/register').send({
    username: name,
    email: `${name}@example.com`,
    password: 'strongpass123'
  });

  const before = await agent.get('/api/auth/get-me');
  assert.equal(before.status, 200);

  const logout = await agent.get('/api/auth/logout');
  assert.equal(logout.status, 200);

  const after = await agent.get('/api/auth/get-me');
  assert.equal(after.status, 401);
});
