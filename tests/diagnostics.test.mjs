import test from 'node:test'
import assert from 'node:assert/strict'
import {
  appendFileSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { resolve } from 'node:path'
import { createDiagnostics, recentDiagnostics } from '../server/diagnostics.mjs'

function fixture(t) {
  const root = mkdtempSync(resolve(import.meta.dirname, '.diagnostics-test-'))
  t.after(() => rmSync(root, { force: true, recursive: true }))
  const dir = resolve(root, 'events')
  return {
    root,
    dir,
    path: resolve(dir, 'events.jsonl'),
    record: createDiagnostics({ dir }),
  }
}

test('diagnostics persist only approved fields and values in private files', (t) => {
  const { dir, path, record } = fixture(t)
  const secret = 'private-dummy-value'
  const input = {
    event: 'sessions',
    code: 'ok',
    status: 200,
    upstreamStatus: 200,
    durationMs: 13.9,
    requestId: '123456abcdef',
  }
  assert.equal(
    record({
      ...input,
      time: secret,
      body: secret,
      authorization: secret,
      tokens: 987654,
      stack: secret,
      prompt: secret,
      ip: secret,
      headers: { secret },
      toJSON: () => secret,
    }),
    true,
  )
  assert.equal(record({ ...input, event: secret }), false)
  assert.equal(record({ ...input, code: secret }), false)
  assert.equal(
    record({
      ...input,
      status: secret,
      upstreamStatus: 999,
      durationMs: -1,
      requestId: secret,
    }),
    true,
  )
  assert.equal(readFileSync(path, 'utf8').includes(secret), false)
  assert.equal(statSync(dir).mode & 0o777, 0o700)
  assert.equal(statSync(path).mode & 0o777, 0o600)
  const [first, second] = recentDiagnostics({ dir })
  assert.equal(new Date(first.time).toISOString(), first.time)
  assert.deepEqual(first, { ...input, time: first.time, durationMs: 14 })
  assert.deepEqual(second, { event: 'sessions', code: 'ok', time: second.time })
})

test('reader revalidates persisted entries and skips incomplete lines', (t) => {
  const { dir, path, record } = fixture(t)
  const item = { event: 'plan', code: 'insufficient-quota', status: 429 }
  record(item)
  const [entry] = recentDiagnostics({ dir })
  for (const extra of [
    { note: 'private' },
    { code: 'private' },
    { time: 'private' },
  ]) {
    appendFileSync(path, JSON.stringify({ ...entry, ...extra }) + '\n')
  }
  appendFileSync(path, '{')
  assert.deepEqual(recentDiagnostics({ dir }), [entry, entry])
})

test('bounded rotation retains the latest rows across restarts', (t) => {
  const { dir, record } = fixture(t)
  const item = { event: 'push', code: 'ok' }
  for (let i = 0; i < 4200; i++) assert.ok(record({ ...item, durationMs: i }))
  assert.ok(createDiagnostics({ dir })({ ...item, durationMs: 4200 }))
  const files = readdirSync(dir).sort()
  assert.deepEqual(files, ['events.jsonl', 'previous.jsonl'])
  for (const f of files) assert.ok(statSync(resolve(dir, f)).size <= 128 * 1024)
  const rows = recentDiagnostics({ dir })
  assert.equal(rows.length, 50)
  assert.equal(rows[0].durationMs, 4151)
  assert.equal(rows.at(-1).durationMs, 4200)
})

test('unsafe destinations are ignored without exposing system errors', (t) => {
  const { root, dir } = fixture(t)
  const dest = resolve(root, 'not-a-log')
  writeFileSync(dest, 'unchanged', { mode: 0o600 })
  const item = { event: 'startup', code: 'ready' }
  assert.equal(createDiagnostics({ dir: dest })(item), false)
  symlinkSync(root, dir)
  assert.equal(createDiagnostics({ dir })(item), false)
  symlinkSync(dest, resolve(root, 'events.jsonl'))
  assert.equal(createDiagnostics({ dir: root })(item), false)
  assert.equal(readFileSync(dest, 'utf8'), 'unchanged')
  assert.deepEqual(recentDiagnostics({ dir: root }), [])
})
