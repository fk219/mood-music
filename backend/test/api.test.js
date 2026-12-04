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
const songService = require('../services/song.service');
const MongoRateLimitStore = require('../services/mongoRateLimitStore');
const mailService = require('../services/mail.service');
const userModel = require('../models/user.model');

let mongod;

before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri('moodmusic_test'));
});

beforeEach(async () => {
  await songCache.clear();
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

test('song cache is shared through MongoDB and reports a hit', async () => {
  await songModel.create({
    url: 'https://example.test/cache.mp3',
    title: 'Cache track',
    posterImage: 'https://example.test/cache.jpg',
    mood: 'happy'
  });
  await songCache.clear();
  songCache.resetStats();

  const first = await songService.getSongsForMood('happy');
  const second = await songService.getSongsForMood('happy');
  assert.equal(first.cacheHit, false);
  assert.equal(second.cacheHit, true);

  const snapshot = await songCache.snapshot();
  assert.equal(snapshot.store, 'mongodb');
  assert.ok(snapshot.size >= 1);
});

test('Mongo rate-limit counters increment, decrement, and reset', async () => {
  const store = new MongoRateLimitStore();
  store.init({ windowMs: 60_000, prefix: 'test-rate:' });
  const first = await store.increment('client-a');
  const second = await store.increment('client-a');
  assert.equal(first.totalHits, 1);
  assert.equal(second.totalHits, 2);

  await store.decrement('client-a');
  const third = await store.increment('client-a');
  assert.equal(third.totalHits, 2);

  await store.resetKey('client-a');
  const reset = await store.increment('client-a');
  assert.equal(reset.totalHits, 1);
});

test('registration sends a verification email and the link verifies the account', async () => {
  const name = `verify${Date.now()}`;
  const email = `${name}@example.com`;
  const register = await request(app)
    .post('/api/auth/register')
    .send({ username: name, email, password: 'strongpass123' });

  assert.equal(register.status, 201);
  const message = mailService.lastMessageForTests();
  assert.ok(message);
  assert.match(message.text, /verify-email\?token=/);

  const token = new URL(message.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token');
  const verified = await request(app).get(`/api/auth/verify-email?token=${encodeURIComponent(token)}`);
  assert.equal(verified.status, 200);
  assert.equal((await userModel.findOne({ email })).verified, true);
});

test('expired verification links are rejected', async () => {
  const user = await userModel.create({
    username: `expired${Date.now()}`,
    email: `expired${Date.now()}@example.com`,
    password: 'hash',
    verificationTokenHash: 'not-a-real-hash',
    verificationExpiresAt: new Date(Date.now() - 1000)
  });
  const response = await request(app).get('/api/auth/verify-email?token=anything');
  assert.equal(response.status, 400);
});

test('forgot and reset password work end to end and revoke old sessions', async () => {
  const name = `reset${Date.now()}`;
  const email = `${name}@example.com`;
  const agent = request.agent(app);
  await agent.post('/api/auth/register').send({
    username: name,
    email,
    password: 'strongpass123'
  });

  const forgot = await request(app).post('/api/auth/forgot-password').send({ email });
  assert.equal(forgot.status, 200);
  const message = mailService.lastMessageForTests();
  const token = new URL(message.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token');

  const reset = await request(app)
    .post('/api/auth/reset-password')
    .send({ token, password: 'newpassword123' });
  assert.equal(reset.status, 200);

  const oldLogin = await request(app)
    .post('/api/auth/login')
    .send({ email, password: 'strongpass123' });
  assert.equal(oldLogin.status, 401);

  const newLogin = await request(app)
    .post('/api/auth/login')
    .send({ email, password: 'newpassword123' });
  assert.equal(newLogin.status, 200);

  const reused = await request(app)
    .post('/api/auth/reset-password')
    .send({ token, password: 'anotherpassword123' });
  assert.equal(reused.status, 400);
});

test('forgot password does not reveal whether an account exists', async () => {
  const unknown = await request(app)
    .post('/api/auth/forgot-password')
    .send({ email: 'nobody@example.com' });
  assert.equal(unknown.status, 200);
  assert.match(unknown.body.message, /If that account exists/);
});

test('login rejects unknown accounts and missing credentials', async () => {
  assert.equal((await request(app).post('/api/auth/login').send({ email: 'missing@example.com', password: 'strongpass123' })).status, 401);
  assert.equal((await request(app).post('/api/auth/login').send({})).status, 400);
});

test('protected account routes reject guests', async () => {
  assert.equal((await request(app).get('/api/auth/get-me')).status, 401);
  assert.equal((await request(app).patch('/api/auth/password').send({ currentPassword: 'a', newPassword: 'password123' })).status, 401);
  assert.equal((await request(app).get('/api/auth/export')).status, 401);
  assert.equal((await request(app).delete('/api/auth/account').send({ password: 'password123' })).status, 401);
});

test('password change validates the current password and revokes the session', async () => {
  const agent = request.agent(app);
  const name = `pass${Date.now()}`;
  await agent.post('/api/auth/register').send({
    username: name,
    email: `${name}@example.com`,
    password: 'strongpass123'
  });

  const wrong = await agent
    .patch('/api/auth/password')
    .send({ currentPassword: 'wrong-password', newPassword: 'newpassword123' });
  assert.equal(wrong.status, 400);

  const short = await agent
    .patch('/api/auth/password')
    .send({ currentPassword: 'strongpass123', newPassword: 'short' });
  assert.equal(short.status, 400);

  const changed = await agent
    .patch('/api/auth/password')
    .send({ currentPassword: 'strongpass123', newPassword: 'newpassword123' });
  assert.equal(changed.status, 200);
  assert.equal((await agent.get('/api/auth/get-me')).status, 401);
});

test('account export and delete require a fresh password confirmation', async () => {
  const agent = request.agent(app);
  const name = `account${Date.now()}`;
  await agent.post('/api/auth/register').send({
    username: name,
    email: `${name}@example.com`,
    password: 'strongpass123'
  });

  const exported = await agent.get('/api/auth/export');
  assert.equal(exported.status, 200);
  assert.equal(exported.body.account.username, name);

  const wrong = await agent.delete('/api/auth/account').send({ password: 'wrong-password' });
  assert.equal(wrong.status, 401);

  const removed = await agent.delete('/api/auth/account').send({ password: 'strongpass123' });
  assert.equal(removed.status, 200);
  assert.equal((await agent.get('/api/auth/get-me')).status, 401);
});

test('mood summary and journal routes require a session', async () => {
  assert.equal((await request(app).get('/api/mood/summary')).status, 401);
  assert.equal((await request(app).post('/api/mood')).status, 401);
});

test('song and library reads are public and reject invalid moods', async () => {
  assert.equal((await request(app).get('/api/song')).status, 200);
  assert.equal((await request(app).get('/api/song/library')).status, 200);
  const invalid = await request(app).post('/api/song').query({ mood: 'invalid' });
  assert.ok([400, 401, 404].includes(invalid.status));
});

test('the demo room opens and does not expose a password', async () => {
  const demo = await request(app).post('/api/auth/demo');
  assert.equal(demo.status, 200);
  assert.equal(demo.body.demo, true);
  assert.equal(demo.body.user.password, undefined);
});

test('health exposes the shared cache stats', async () => {
  const response = await request(app).get('/health');
  assert.equal(response.status, 200);
  assert.equal(response.body.cache.store, 'mongodb');
  assert.equal(typeof response.body.cache.size, 'number');
});
