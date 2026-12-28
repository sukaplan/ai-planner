import test from 'node:test'
import assert from 'node:assert/strict'
import { requestPlan } from '../src/services/ai.mjs'
import { readClientLogs, clearClientLogs, recordClient } from '../src/services/clientLog.mjs'

test('diagnostics discard credentials, free text and usage across client requests', async (t) => {
  clearClientLogs()
  const secret = 'dummy-private-data'
  let reply
  t.mock.method(globalThis, 'fetch', async () => reply)
  reply = Response.json(
    { error: secret, detail: secret },
    { status: 500, headers: { 'X-Planner-Ref': secret } },
  )
  await assert.rejects(requestPlan(secret, false), { message: 'failed' })
  reply = Response.json(
    { title: secret, steps: [[secret, 1, secret]], tokens: 777777777 },
    { headers: { 'X-Planner-Ref': '0123abcd4567' } },
  )
  await requestPlan(secret, true, 1)
  const entries = readClientLogs()
  assert.equal(entries.length, 2)
  assert.equal(entries[0].requestId, '0123abcd4567')
  assert.equal(entries[1].requestId, undefined)
  assert.equal(entries[1].code, 'failed')
  assert.doesNotMatch(JSON.stringify(entries), /dummy-private|777777777|tokens/)
  for (let i = 0; i < 40; i++)
    recordClient({ event: 'plan', code: 'ok', secret })
  assert.equal(readClientLogs().length, 30)
  clearClientLogs()
  assert.deepEqual(readClientLogs(), [])
})
