import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, mkdir, symlink, writeFile, rm } from 'node:fs/promises'
import { plannerServer } from '../server/server.mjs'

async function start(t, opts) {
  const server = plannerServer({ record: () => {}, ...opts }).listen(
    0,
    '127.0.0.1',
  )
  await once(server, 'listening')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const url = 'http://127.0.0.1:' + server.address().port
  return {
    get: (path) => fetch(url + path),
    plan: (data = {}, headers = {}) =>
      fetch(url + '/api/plan', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify(data),
      }),
  }
}

test('serves only public built assets, works without a key', async (t) => {
  const root = await mkdtemp(process.cwd() + '/.planner-test-')
  t.after(() => rm(root, { recursive: true, force: true }))
  const dist = root + '/dist'
  await mkdir(dist)
  await writeFile(dist + '/index.html', 'planner')
  await writeFile(root + '/private.js', 'hidden')
  await symlink(root + '/private.js', dist + '/link.js')
  const { get, plan } = await start(t, { apiKey: '', dist })
  assert.equal(await (await get('/')).text(), 'planner')
  for (const path of ['/link.js', '/..%2fprivate.js', '/server.mjs', '/%zz']) {
    assert.equal((await get(path)).status, 404)
  }
  assert.deepEqual(await (await get('/api/config')).json(), {
    available: false,
  })
  assert.equal((await plan({ text: 'Sketch' })).status, 503)
})

test('validates before billing and sends one bounded capture only', async (t) => {
  let submitted
  const { get, plan } = await start(t, {
    apiKey: 'test',
    request: async (_, options) => {
      submitted = JSON.parse(options.body)
      const content = JSON.stringify({
        title: 'Draw',
        steps: [{ action: 'Draw a cup', minutes: 2, tiny: 'Draw a circle' }],
      })
      return Response.json({
        choices: [{ message: { content } }],
        usage: { total_tokens: 110 },
      })
    },
  })
  assert.deepEqual(await (await get('/api/config')).json(), { available: true })
  for (const text of ['', null, 42, 'a'.repeat(801)])
    assert.equal((await plan({ text })).status, 400)
  assert.equal((await plan({ text: 'z'.repeat(8000) })).status, 413)
  assert.equal(
    (await plan({ text: 'a' }, { 'sec-fetch-site': 'cross-site' })).status,
    403,
  )
  assert.equal(submitted, undefined)
  const response = await plan({
    text: 'Sketch',
    small: true,
    history: 'private',
  })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    title: 'Draw',
    steps: [['Draw a cup', 2, 'Draw a circle']],
    tokens: 110,
  })
  assert.equal(submitted.store, false)
  assert.equal(submitted.model, process.env.PLANNER_MODEL || 'gpt-6-luna')
  assert.equal(submitted.messages.length, 2)
  assert.equal(submitted.messages[1].content, 'Sketch')
  assert.ok(!JSON.stringify(submitted).includes('private'))
  assert.equal(submitted.response_format.json_schema.strict, true)
  assert.equal(submitted.max_completion_tokens, 640)
})

test('new hobbies receive specific steps and generic timer suggestions are rejected', async (t) => {
  let action = 'Pick a LEGO model and assemble its base'
  let prompt
  const { plan } = await start(t, {
    apiKey: 'test',
    request: async (_, options) => {
      prompt = JSON.parse(options.body).messages[0].content
      const content = JSON.stringify({
        title: 'Try LEGO building',
        steps: [{ action, minutes: 5, tiny: 'Choose a model theme' }],
      })
      return Response.json({
        choices: [{ message: { content } }],
        usage: { total_tokens: 120 },
      })
    },
  })
  const input = { text: 'Start a new LEGO hobby' }
  const result = await plan(input)
  assert.equal(result.status, 200)
  assert.equal((await result.json()).steps[0][0], action)
  assert.match(prompt, /new hobby/)
  assert.match(prompt, /checkable result/)
  assert.match(prompt, /Bundle preparation with real practice/)
  assert.match(prompt, /speaking, writing or recall/)
  action = 'Start with five minutes on “Start a new LEGO hobby”'
  const rejected = await plan(input)
  assert.equal(rejected.status, 502)
  assert.deepEqual(await rejected.json(), { error: 'invalid-plan' })
})

test('custom daily sessions require a bounded count and a distinct action per day', async (t) => {
  const text = 'Learn French'
  const actions = [
    'Say three French greetings from memory',
    'Introduce yourself using two sentences',
    'Ask for directions and repeat the answer',
    'Record a short conversation using all three skills',
  ]
  const prompts = []
  let reply = actions
  const { plan } = await start(t, {
    apiKey: 'test',
    request: async (_, options) => {
      prompts.push(JSON.parse(options.body).messages[0].content)
      const content = JSON.stringify({
        title: text,
        steps: reply.map((action) => ({
          action,
          minutes: 8,
          tiny: 'Say bonjour',
        })),
      })
      return Response.json({
        choices: [{ message: { content } }],
        usage: { total_tokens: 180 },
      })
    },
  })
  for (const sessions of [null, 0, 5, 1.5, '3', true]) {
    assert.equal((await plan({ text, sessions })).status, 400)
  }
  assert.equal(
    (await plan({ text, sessions: 1, fitness: ['Walking'] })).status,
    400,
  )
  assert.equal(prompts.length, 0)
  assert.equal((await plan({ text, sessions: 4 })).status, 200)
  assert.match(prompts[0], /exactly 4 daily sessions/)
  assert.match(prompts[0], /speaking, writing or recall/)
  assert.equal((await plan({ text, sessions: 3 })).status, 502)
  reply = [actions[0]]
  assert.equal((await plan({ text, sessions: 1 })).status, 200)
  assert.match(prompts[2], /exactly 1 daily session,/)
  assert.equal((await plan({ text, sessions: 2 })).status, 502)
  reply = [actions[0], actions[0].toUpperCase()]
  assert.equal((await plan({ text, sessions: 2 })).status, 502)
})

test('provider errors identify the cause without exposing provider text', async (t) => {
  let failure
  const { plan } = await start(t, {
    apiKey: 'test',
    request: async () => failure,
  })
  for (const [status, code, expected, error] of [
    [429, 'insufficient_quota', 429, 'insufficient-quota'],
    [429, 'rate_limit_exceeded', 429, 'provider-limit'],
    [401, 'invalid_api_key', 502, 'invalid-key'],
    [404, 'model_not_found', 502, 'model-unavailable'],
    [500, 'server_error', 502, 'provider-error'],
  ]) {
    failure = Response.json(
      { error: { code, message: 'sensitive text' } },
      { status },
    )
    const response = await plan({ text: 'Try pottery' })
    assert.equal(response.status, expected)
    assert.deepEqual(await response.json(), { error })
  }
})

test('provider failures never leak content or bypass the call cap', async (t) => {
  let calls = 0
  const { plan } = await start(t, {
    apiKey: 'test',
    request: async () => {
      if (++calls === 1) throw new Error('secret')
      return Response.json({
        choices: [{ message: { content: '{}' } }],
        usage: { total_tokens: 50 },
      })
    },
  })
  for (let i = 0; i < 5; i++) {
    const res = await plan({ text: 'Goal' })
    assert.equal(res.status, 502)
    assert.deepEqual(await res.json(), {
      error: i === 0 ? 'provider-network' : 'invalid-plan',
    })
  }
  assert.equal((await plan({ text: 'Goal' })).status, 429)
  assert.equal(calls, 5)
})

test('fitness input restricts activity names and checks count and effort', async (t) => {
  let calls = 0
  const { plan } = await start(t, {
    apiKey: 'test',
    request: async (_, options) => {
      const prompt = JSON.parse(options.body).messages[0].content
      assert.ok(prompt.includes('Walking'))
      calls++
      const content = JSON.stringify({
        title: 'Weekly workouts',
        steps: [
          {
            action: 'Walk a familiar route',
            minutes: 15,
            tiny: 'Walk for a minute',
          },
        ],
      })
      return Response.json({
        choices: [{ message: { content } }],
        usage: { total_tokens: 40 },
      })
    },
  })
  const text = 'Build a gentle weekly workout routine'
  for (const fitness of [[], ['Running'], ['Yoga', 'Yoga'], 'Walking']) {
    assert.equal((await plan({ text, fitness })).status, 400)
  }
  assert.equal(calls, 0)
  assert.equal((await plan({ text, fitness: ['Walking'] })).status, 200)
  assert.equal((await plan({ text, fitness: ['Walking', 'Yoga'] })).status, 502)
  assert.equal(
    (await plan({ text, fitness: ['Walking'], small: true })).status,
    502,
  )
})

test('diagnostics link a bounded session response to a random reference without request or provider details', async (t) => {
  const logged = []
  let submitted
  const { plan, get } = await start(t, {
    apiKey: 'private-fixture',
    record: (row) => logged.push(row),
    request: async (_, opts) => {
      submitted = JSON.parse(opts.body)
      return Response.json({
        choices: [{ finish_reason: 'length', message: { content: '' } }],
        usage: { total_tokens: 1234567 },
      })
    },
  })
  const response = await plan({ text: 'private-fixture', sessions: 4 })
  assert.equal(response.status, 502)
  assert.equal(submitted.max_completion_tokens, 640)
  if (submitted.model === 'gpt-6-luna')
    assert.equal(submitted.reasoning_effort, 'none')
  assert.deepEqual(await response.json(), { error: 'output-truncated' })
  const id = response.headers.get('X-Planner-Ref')
  assert.match(id, /^[a-f0-9]{12}$/)
  const record = logged.find((e) => e.requestId === id)
  assert.equal(record.event, 'sessions')
  assert.equal(record.code, 'output-truncated')
  assert.equal(record.upstreamStatus, 200)
  assert.equal(record.status, 502)
  assert.ok(record.durationMs >= 0)
  assert.doesNotMatch(
    JSON.stringify(logged),
    /private-fixture|tokens|1234567|authorization/i,
  )
  assert.equal((await get('/.planner-logs/events.jsonl')).status, 404)
  assert.equal((await get('/api/logs')).status, 404)
  assert.equal(
    (await plan({ text: 'Test' }, { 'sec-fetch-site': 'same-site' })).status,
    403,
  )
})

test('API failure codes distinguish incomplete, empty, unavailable and unreadable responses', async (t) => {
  let response
  const { plan } = await start(t, {
    apiKey: 'dummy',
    request: async () => response,
  })
  for (const [content, expected] of [
    ['', 'empty-response'],
    ['{', 'invalid-response'],
    ['{}', 'invalid-plan'],
  ]) {
    response = Response.json({
      choices: [{ message: { content } }],
      usage: { total_tokens: 70 },
    })
    assert.deepEqual(await (await plan({ text: 'Test' })).json(), {
      error: expected,
    })
  }
  response = Response.json({ choices: [{ message: { refusal: 'private' } }] })
  assert.deepEqual(await (await plan({ text: 'Test' })).json(), {
    error: 'refused',
  })
  response = Response.json({ error: { message: 'private' } }, { status: 400 })
  assert.deepEqual(await (await plan({ text: 'Test' })).json(), {
    error: 'provider-rejected',
  })
})
