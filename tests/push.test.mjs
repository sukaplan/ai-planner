import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { Readable } from 'node:stream'
import { runInNewContext } from 'node:vm'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import * as push from 'web-push'
import { setupPush, validate, due } from '../server/push.mjs'

const data = {
  subscription: {
    endpoint: 'https://fcm.googleapis.com/fcm/send/abcdefghijklm',
    keys: {
      p256dh: push.generateVAPIDKeys().publicKey,
      auth: randomBytes(16).toString('base64url'),
    },
  },
  zone: 'America/New_York',
  plans: [{ start: '2027-01-04', time: '00:05', days: [0], end: '2027-04-01' }],
}
const monday = new Date('2027-01-04T04:50Z') // Sunday 23:50 Eastern
test('15 minute lead follows zone, DST, date window, completion and weekdays', () => {
  assert.equal(due(data, monday), '2027-01-04T00:05')
  assert.equal(due(data, new Date('2027-03-15T03:50Z')), '2027-03-15T00:05')
  assert.equal(due(data, new Date('2027-03-16T03:50Z')), undefined)
  assert.equal(due(data, new Date('2027-04-05T03:50Z')), 'expired')
  assert.equal(
    due(
      { ...data, plans: [{ ...data.plans[0], skip: ['2027-01-04'] }] },
      monday,
    ),
    undefined,
  )
})
test('strict Web Push provider allowlist and safe fields only', () => {
  for (const endpoint of [
    'https://127.0.0.1:3000/',
    'https://push.apple.com.evil/abcdefghijklm',
    'https://push.apple.com@fake.test/abcdefghijklm',
    'https://fcm.googleapis.com/fcm/send/../admin',
  ]) {
    assert.throws(() =>
      validate({ ...data, subscription: { ...data.subscription, endpoint } }),
    )
  }
  assert.deepEqual(
    validate({ ...data, title: 'private' }).subscription,
    data.subscription,
  )
  assert.equal(validate({ ...data, title: 'private' }).title, undefined)
})
test('opt-in persistence, encrypted dispatch, deduplication, revocation without any live push', async (t) => {
  const dir = await mkdtemp('./.push-test-')
  t.after(() => rm(dir, { recursive: true, force: true }))
  let count = 0
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, data.subscription.endpoint)
    assert.equal(options.method, 'POST')
    assert.equal(options.redirect, 'error')
    assert.equal(options.headers['Content-Encoding'], 'aes128gcm')
    assert.equal(options.body.includes('workout'), false)
    count++
    return new Response(null, { status: 201 })
  })
  const setup = () => setupPush({ dir })
  let service = setup()
  const run = (method, token = 'a'.repeat(64), site = 'same-origin') => {
    const req = Readable.from([
      JSON.stringify({ ...data, title: 'private content' }),
    ])
    req.headers = {
      'sec-fetch-site': site,
      'content-type': 'application/json',
      'x-planner-device': token,
    }
    req.method = method
    return service.handle(req, {}, (_, status) => status)
  }
  assert.equal(await run('PUT', undefined, 'cross-site'), 403)
  assert.equal(await run('PUT', ''), 403)
  assert.equal(await run('PUT'), 200)
  assert.ok(
    !(await readFile(dir + '/state.json', 'utf8')).includes('private content'),
  )
  await service.tick(monday)
  assert.equal(count, 1)
  service = setup()
  await service.tick(monday)
  assert.equal(count, 1)
  await run('DELETE', 'b'.repeat(64))
  await service.tick(new Date('2027-01-11T04:50Z'))
  assert.equal(count, 2)
  await run('DELETE')
  await service.tick(new Date('2027-01-18T04:50Z'))
  assert.equal(count, 2)
})

test('worker displays a generic alert and returns to the existing planner on tap', async () => {
  const listeners = {},
    calls = []
  const tab = {
    url: 'https://example.test/',
    focus: async () => calls.push('focus'),
    postMessage: (msg) => calls.push(msg),
  }
  const self = {
    addEventListener: (type, fn) => (listeners[type] = fn),
    registration: { showNotification: async (title) => calls.push(title) },
    clients: { matchAll: async () => [tab] },
    location: { origin: 'https://example.test' },
  }
  runInNewContext(
    await readFile(
      new URL('../public/push-worker.js', import.meta.url),
      'utf8',
    ),
    { self, URL },
  )
  for (const type of ['push', 'notificationclick']) {
    let pending
    listeners[type]({
      waitUntil: (p) => (pending = p),
      notification: { close: () => calls.push('close') },
    })
    await pending
  }
  assert.deepEqual(calls, [
    'Ready for your workout?',
    'close',
    'focus',
    'workout-today',
  ])
})

test('date-specific workout times accept only a map of local dates to times', () => {
  const plan = data.plans[0]
  const parse = (times) =>
    validate({ ...data, plans: [{ ...plan, times }] }).plans[0]
  const times = { '2027-01-04': '13:15' }
  assert.deepEqual(parse(times).times, times)
  for (const invalid of [
    null,
    [],
    '13:15',
    { title: 'private' },
    { '2027-01-04': '24:00' },
    { '2027-02-29': '09:00' },
  ]) {
    assert.throws(() => parse(invalid))
  }
})
