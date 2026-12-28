import { readConfig } from './config.mjs'
import { setupPush } from './push.mjs'
import { randomBytes } from 'node:crypto'
import { createDiagnostics } from './diagnostics.mjs'
import { createServer } from 'node:http'
import { readFile, realpath } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.jpg': 'image/jpeg',
}

function json(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  })
  res.end(JSON.stringify(body))
}

const strictObject = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})
const string = { type: 'string' }
const timerPrompt =
  /^(?:start with|spend|set a timer for) (?:one|two|three|five|ten|fifteen|twenty|thirty|\d+) min(?:ute)?s?\b/i
const schema = strictObject({
  title: string,
  steps: {
    type: 'array',
    items: strictObject({
      action: string,
      minutes: { type: 'integer' },
      tiny: string,
    }),
  },
})

// Only send our own codes to the client. Provider messages can echo credentials.
class PlanningError extends Error {
  constructor(status, code) {
    super(code)
    this.status = status
  }
}

async function providerError(response) {
  const body = await response.json().catch(() => null)
  const { code, type } = body?.error || {}
  if (
    [code, type].includes('insufficient_quota') ||
    code === 'billing_hard_limit_reached'
  )
    return new PlanningError(429, 'insufficient-quota')
  if (response.status === 429) return new PlanningError(429, 'provider-limit')
  if (response.status === 401 || code === 'invalid_api_key')
    return new PlanningError(502, 'invalid-key')
  if (
    response.status === 404 ||
    code === 'model_not_found' ||
    code === 'model_not_available'
  )
    return new PlanningError(502, 'model-unavailable')
  return new PlanningError(
    502,
    response.status >= 500 ? 'provider-error' : 'provider-rejected',
  )
}

function goalPrompt(sessions, small) {
  const count = sessions
    ? `exactly ${sessions} daily session${sessions === 1 ? '' : 's'}, one step per session`
    : '2–4 daily sessions, or one step for a simple task'
  return (
    `In the user's language, give a short title and ${count}. ` +
    'Make each session distinct, achievable and specific, with a checkable result in 12 words or fewer. Bundle preparation with real practice. Never devote a session solely to choosing or finding materials. For a new hobby, complete a small first attempt without assuming equipment or purchases. For languages, practice speaking, writing or recall every session, e.g. learn three greetings and say them from memory. ' +
    'Do not restate the goal or suggest a timer. Put effort estimates (1–30) only in the minutes field. In tiny give a concrete one-minute version. No personal details, filler, dates, diagnosis or claims of completion. ' +
    (small
      ? 'First session at most 3 minutes.'
      : 'First session at most 10 minutes.')
  )
}

async function generate(
  request,
  apiKey,
  text,
  small,
  fitness,
  sessions,
  trace,
) {
  const model = readConfig().model
  const signal = AbortSignal.timeout(18000)
  try {
    const response = await request(
      'https://api.openai.com/v1/chat/completions',
      {
        method: 'POST',
        signal,
        redirect: 'error',
        headers: {
          authorization: 'Bearer ' + apiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model,
          ...(model === 'gpt-6-luna' ? { reasoning_effort: 'none' } : {}),
          store: false,
          max_completion_tokens: 640,
          messages: [
            {
              role: 'system',
              content: fitness
                ? 'Give exactly one concrete beginner workout per type in this order: ' +
                  fitness.join(', ') +
                  '. Title: Weekly workouts. Each step names its type and gives one practical session under 14 words, 5–' +
                  (small ? 10 : 20) +
                  ' minutes. Include a gentle one-minute backup in tiny. No medical advice or performance claims.'
                : goalPrompt(sessions, small),
            },
            { role: 'user', content: text },
          ],
          response_format: {
            type: 'json_schema',
            json_schema: { name: 'plan', strict: true, schema },
          },
        }),
      },
    )
    trace.upstreamStatus = response.status
    if (!response.ok) throw await providerError(response)
    const data = await response.json()
    const choice = data?.choices?.[0]
    const usage = data?.usage
    if (choice?.finish_reason === 'length')
      throw new PlanningError(502, 'output-truncated')
    if (choice?.message?.refusal || choice?.finish_reason === 'content_filter')
      throw new PlanningError(502, 'refused')
    if (!choice?.message?.content)
      throw new PlanningError(502, 'empty-response')
    const parsed = JSON.parse(choice.message.content)
    const { title, steps } = parsed || {}
    if (
      Array.isArray(steps) &&
      sessions !== undefined &&
      steps.length !== sessions
    )
      throw new PlanningError(502, 'session-count')
    const tokens = usage?.total_tokens
    const valid = (s) => typeof s === 'string' && s.trim() && s.length <= 180
    if (
      !Number.isSafeInteger(tokens) ||
      tokens <= 0 ||
      !valid(title) ||
      !Array.isArray(steps) ||
      steps.some((step) => !step || typeof step !== 'object') ||
      (fitness &&
        (steps.length !== fitness.length ||
          steps.some(
            ({ minutes }) => minutes < 5 || minutes > (small ? 10 : 20),
          ))) ||
      !steps.length ||
      steps.length > 4 ||
      !steps.every(
        ({ action, minutes, tiny }) =>
          valid(action) &&
          (fitness || !timerPrompt.test(action.trim())) &&
          valid(tiny) &&
          Number.isInteger(minutes) &&
          minutes >= 1 &&
          minutes <= 30,
      ) ||
      (!fitness &&
        new Set(steps.map(({ action }) => action.trim().toLowerCase())).size !==
          steps.length)
    )
      throw new PlanningError(502, 'invalid-plan')
    return {
      title,
      steps: steps.map(({ action, minutes, tiny }) => [action, minutes, tiny]),
      tokens,
    }
  } catch (error) {
    if (error instanceof PlanningError) throw error
    if (signal.aborted || error?.name === 'TimeoutError')
      throw new PlanningError(504, 'provider-timeout')
    throw new PlanningError(
      502,
      trace.upstreamStatus ? 'invalid-response' : 'provider-network',
    )
  }
}

export function plannerServer({
  dist = resolve(import.meta.dirname, '../dist'),
  apiKey = readConfig().apiKey,
  request = fetch,
  pushOptions,
  record = createDiagnostics(),
} = {}) {
  // Single-user preview. Charge attempts, including failed calls, against a small rolling budget.
  const attempts = []
  const push = setupPush({ ...pushOptions, record })
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'",
    )
    const path = req.url.split('?')[0]
    // The log boundary never receives request data, headers or provider bodies.
    const trace = {}
    if (['/api/plan', '/api/config', '/api/push'].includes(path)) {
      trace.requestId = randomBytes(6).toString('hex')
      trace.event =
        path === '/api/plan' ? 'plan' : path === '/api/push' ? 'push' : 'config'
      const started = performance.now()
      res.setHeader('X-Planner-Ref', trace.requestId)
      let logged = false
      const finish = (disconnected = false) => {
        if (logged) return
        logged = true
        record({
          ...trace,
          status: disconnected ? undefined : res.statusCode,
          code: disconnected
            ? 'client-disconnected'
            : trace.code || (res.statusCode >= 400 ? 'failed' : 'ok'),
          durationMs: performance.now() - started,
        })
      }
      res.once('finish', () => finish())
      res.once('close', () => finish(true))
    }
    const respond = (res, status, body) => {
      trace.code =
        body.error ||
        (trace.event === 'config' ? (apiKey ? 'ready' : 'no-key') : 'ok')
      return json(res, status, body)
    }
    if (path === '/api/push') return push.handle(req, res, respond)
    if (path === '/api/config' && req.method === 'GET')
      return respond(res, 200, { available: !!apiKey })
    if (path === '/api/plan' && req.method === 'POST') {
      if (!apiKey) return respond(res, 503, { error: 'unavailable' })
      if (
        (req.headers['sec-fetch-site'] &&
          req.headers['sec-fetch-site'] !== 'same-origin') ||
        (!req.headers['sec-fetch-site'] && req.headers.origin)
      )
        return respond(res, 403, { error: 'cross-site' })
      if (req.headers['content-type']?.split(';')[0] !== 'application/json')
        return respond(res, 415, { error: 'json-required' })
      let text, small, fitness, sessions
      try {
        let body = ''
        req.setEncoding('utf8')
        for await (const chunk of req.iterator({ destroyOnReturn: false })) {
          body += chunk
          if (body.length > 6000)
            return respond(res, 413, { error: 'too-large' })
        }
        ;({ text, small = false, fitness, sessions } = JSON.parse(body))
      } catch {
        return respond(res, 400, { error: 'invalid-json' })
      }
      if (
        typeof text !== 'string' ||
        !text.trim() ||
        text.length > 800 ||
        typeof small !== 'boolean' ||
        (sessions !== undefined &&
          (fitness !== undefined ||
            !Number.isInteger(sessions) ||
            sessions < 1 ||
            sessions > 4)) ||
        (fitness !== undefined &&
          (!Array.isArray(fitness) ||
            !fitness.length ||
            fitness.length > 3 ||
            new Set(fitness).size !== fitness.length ||
            !fitness.every((t) => ['Strength', 'Walking', 'Yoga'].includes(t))))
      ) {
        return respond(res, 400, { error: 'invalid-input' })
      }
      trace.event = fitness ? 'workout' : sessions ? 'sessions' : 'plan'
      const now = Date.now()
      while (attempts[0] <= now - 86400000) attempts.shift()
      if (attempts.length >= 40 || attempts.at(-5) > now - 60000)
        return respond(res, 429, { error: 'limit' })
      attempts.push(now)
      try {
        return respond(
          res,
          200,
          await generate(
            request,
            apiKey,
            text.trim(),
            small,
            fitness,
            sessions,
            trace,
          ),
        )
      } catch (err) {
        if (err instanceof PlanningError)
          return respond(res, err.status, { error: err.message })
        return respond(res, 502, { error: 'planning-failed' })
      }
    }
    if (!['GET', 'HEAD'].includes(req.method))
      return json(res, 405, { error: 'method' })
    try {
      const file = path === '/' ? '/index.html' : decodeURIComponent(path)
      const mime = types[extname(file)]
      const candidate = resolve(dist, '.' + file)
      if (
        mime &&
        candidate.startsWith(dist + sep) &&
        (await realpath(candidate)).startsWith(dist + sep)
      ) {
        const data = await readFile(candidate)
        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': data.length,
          'Cache-Control': 'no-cache',
        })
        return res.end(req.method === 'HEAD' ? undefined : data)
      }
    } catch {
      /* unknown or malformed file */
    }
    return json(res, 404, { error: 'missing' })
  })
  server.on('listening', () =>
    record({ event: 'startup', code: apiKey ? 'ready' : 'no-key' }),
  )
  server.on('listening', push.start).on('close', push.stop)
  return server
}

if (import.meta.main) {
  const { port } = readConfig()
  plannerServer().listen(port, '0.0.0.0', () =>
    console.log('Planner listening on port ' + port),
  )
}
