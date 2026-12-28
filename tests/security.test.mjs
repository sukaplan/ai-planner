import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import test from 'node:test'
import { plannerServer } from '../server/server.mjs'

// Exercise the application handler in memory. No ports, real keys or network.
const dummyKey = 'dummy-planner-credential'
const fixture = 'private calendar fixture'
function harness(request) {
  const server = plannerServer({ apiKey: dummyKey, request, record: () => {} })
  const [handle] = server.listeners('request')
  return async (body) => {
    const req = Readable.from(body ? [JSON.stringify(body)] : [])
    req.url = body ? '/api/plan' : '/api/config'
    req.method = body ? 'POST' : 'GET'
    req.headers = {
      'sec-fetch-site': 'same-origin',
      'content-type': 'application/json',
      'x-planner-device': 'dummy-device',
      cookie: 'dummy-cookie',
    }
    const headers = new Headers()
    const res = new EventEmitter()
    res.setHeader = (k, v) => headers.set(k, v)
    res.getHeader = (k) => headers.get(k)
    res.writeHead = (status, fields) => {
      res.statusCode = status
      for (const [k, v] of Object.entries(fields)) headers.set(k, v)
    }
    res.end = (data) => {
      res.body = JSON.parse(data)
      res.emit('finish')
    }
    await handle(req, res)
    assert.equal(headers.get('cache-control'), 'no-store')
    assert.equal(headers.get('referrer-policy'), 'no-referrer')
    assert.equal(headers.get('x-content-type-options'), 'nosniff')
    assert.doesNotMatch(
      JSON.stringify([res.body, [...headers]]),
      /dummy-planner-credential|private calendar fixture|dummy-device|dummy-cookie/,
    )
    return res
  }
}

test('server credentials are scoped to the provider request and never returned', async () => {
  let sent
  const handle = harness(async (url, options) => {
    sent = { url, ...options }
    const content = JSON.stringify({
      title: 'Study',
      steps: [
        {
          action: 'Write three sentences',
          minutes: 10,
          tiny: 'Write one word',
        },
      ],
    })
    return Response.json({
      choices: [{ message: { content } }],
      usage: { total_tokens: 150 },
      metadata: fixture,
    })
  })
  assert.equal((await handle()).body.available, true)
  assert.equal(sent, undefined)
  const result = await handle({ text: 'Study', calendar: fixture })
  assert.equal(result.statusCode, 200)
  assert.equal(sent.url, 'https://api.openai.com/v1/chat/completions')
  assert.equal(sent.redirect, 'error')
  assert.equal(sent.headers.authorization, 'Bearer ' + dummyKey)
  assert.equal(JSON.parse(sent.body).store, false)
  assert.doesNotMatch(
    sent.body,
    /dummy-planner-credential|private calendar fixture/,
  )
  assert.doesNotMatch(JSON.stringify(sent.headers), /dummy-device|dummy-cookie/)
})

test('provider error details and transport exceptions stay private', async () => {
  const service = harness(async () =>
    Response.json(
      {
        error: { code: 'invalid_api_key', message: dummyKey, details: fixture },
      },
      { status: 401 },
    ),
  )
  const failed = await service({ text: 'Study' })
  assert.equal(failed.body.error, 'invalid-key')
  const transport = harness(async () => {
    throw Error(dummyKey + fixture)
  })
  assert.ok((await transport({ text: 'Study' })).statusCode >= 500)
})
