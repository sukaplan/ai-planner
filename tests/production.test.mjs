import test from 'node:test'
import assert from 'node:assert/strict'
import { readConfig } from '../server/config.mjs'
import { checkAI } from '../scripts/check-ai.mjs'
import { deploy } from '../scripts/deploy-render.mjs'

const env = {
  OPENAI_API_KEY: 'placeholder',
  RENDER_API_KEY: 'render-test',
  RENDER_SERVICE_ID: 'srv-example',
  GITHUB_SHA: 'a'.repeat(40),
  PLANNER_MODEL: 'sample',
}
test('server reads runtime settings and defaults to local planning', () => {
  assert.equal(readConfig({}).apiKey, '')
  assert.equal(readConfig({ PORT: '10000' }).port, 10000)
  assert.throws(() => readConfig({ PORT: 'invalid' }))
  assert.equal(readConfig({ OPENAI_API_KEY: '  example ' }).apiKey, 'example')
})
test('check fails closed and never repeats provider body or credentials', async () => {
  await assert.rejects(checkAI(readConfig({})), /Missing OPENAI_API_KEY/)
  await assert.rejects(
    checkAI(
      readConfig(env),
      async () => new Response('placeholder', { status: 401 }),
    ),
    { message: 'OpenAI rejected the key.' },
  )
  await checkAI(readConfig(env), async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/models/sample')
    assert.equal(options.redirect, 'error')
    return Response.json({ id: 'sample' })
  })
})
test('deploy checks repository before syncing any secrets', async () => {
  let calls = 0
  await assert.rejects(
    deploy(env, async () => {
      calls++
      return Response.json({
        type: 'web_service',
        branch: 'main',
        repo: 'https://github.com/other/project',
      })
    }),
    /Expected a Render/,
  )
  assert.equal(calls, 1)
})
test('deploy updates individual variables and verifies the running server without forwarding credentials', async () => {
  const requests = []
  await deploy(
    env,
    async (url, options) => {
      requests.push([url, options])
      assert.equal(options.redirect, 'error')
      if (url.endsWith('api/config')) {
        assert.equal(options.headers, undefined)
        return Response.json({ available: true })
      }
      assert.equal(options.headers.Authorization, 'Bearer render-test')
      assert.ok(
        url.startsWith('https://api.render.com/v1/services/srv-example'),
      )
      if (url.endsWith('srv-example'))
        return Response.json({
          repo: 'https://github.com/sukaplan/ai-planner',
          branch: 'main',
          type: 'web_service',
          serviceDetails: { url: 'https://service.onrender.com' },
        })
      if (url.endsWith('/deploys')) return Response.json({ id: 'dep-example' })
      return Response.json({ status: 'live' })
    },
    async () => {},
  )
  assert.equal(requests.length, 6)
  assert.ok(requests[2][0].endsWith('/env-vars/OPENAI_API_KEY'))
  assert.equal(requests[2][1].method, 'PUT')
  assert.deepEqual(JSON.parse(requests[2][1].body), { value: 'placeholder' })
  assert.deepEqual(JSON.parse(requests[3][1].body), {
    commitId: env.GITHUB_SHA,
  })
})
