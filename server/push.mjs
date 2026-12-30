import { createHash } from 'node:crypto'
import {
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
  existsSync,
} from 'node:fs'
import { resolve } from 'node:path'

// Never follow redirects or send requests outside known browser push services.
const providers =
  /^https:\/\/(?:fcm\.googleapis\.com\/fcm\/send|updates\.push\.services\.mozilla\.com\/wpush\/v[12]|(?:[a-z0-9-]+\.)?push\.apple\.com)\/[A-Za-z0-9_:=.-]{12,2048}$/
const iso = (d) =>
  typeof d === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  new Date(d).toISOString().slice(0, 10) === d
const validTime = (time) =>
  typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
export function validate({
  subscription: {
    endpoint,
    keys: { p256dh, auth },
  },
  plans,
  zone,
}) {
  if (
    !providers.test(endpoint) ||
    typeof endpoint !== 'string' ||
    typeof p256dh !== 'string' ||
    typeof auth !== 'string' ||
    !/^B[\w-]{86}$/.test(p256dh) ||
    !/^[\w-]{22}$/.test(auth)
  )
    throw Error()
  if (
    typeof zone !== 'string' ||
    zone.length > 80 ||
    !Array.isArray(plans) ||
    !plans.length ||
    plans.length > 12
  )
    throw Error()
  new Intl.DateTimeFormat('en', { timeZone: zone })
  return {
    subscription: { endpoint, keys: { p256dh, auth } },
    zone,
    plans: plans.map(({ time, start, end, days, skip, times }) => {
      if (
        !iso(start) ||
        (end && (!iso(end) || end < start)) ||
        (skip &&
          (!Array.isArray(skip) || skip.length > 30 || !skip.every(iso))) ||
        !validTime(time) ||
        (times !== undefined &&
          (!times ||
            typeof times !== 'object' ||
            Array.isArray(times) ||
            !Object.entries(times).every(
              ([day, slot]) => iso(day) && validTime(slot),
            ))) ||
        !Array.isArray(days) ||
        !days.length ||
        days.length > 7 ||
        !days.every((d) => Number.isInteger(d) && d >= 0 && d < 7)
      )
        throw Error()
      return { time, start, end, days, skip, ...(times ? { times } : {}) }
    }),
  }
}
export function due(record, now) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: record.zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(+now + 15 * 60000))
      .map((p) => [p.type, p.value]),
  )
  const day = [parts.year, parts.month, parts.day].join('-'),
    time = parts.hour + ':' + parts.minute
  const weekday = (new Date(day).getUTCDay() + 6) % 7
  const stamp = day + 'T' + time
  if (record.sent?.includes(stamp)) return
  if (record.plans.every((p) => p.end && day > p.end)) return 'expired'
  if (
    record.plans.some(
      (p) =>
        p.start <= day &&
        (!p.end || day <= p.end) &&
        !p.skip?.includes(day) &&
        p.days.includes(weekday) &&
        (p.times?.[day] ?? p.time) === time,
    )
  )
    return stamp
}

async function dispatch(push, keys, sub) {
  const msg = push.generateRequestDetails(sub, 'workout', {
    TTL: 600,
    vapidDetails: {
      ...keys,
      subject: process.env.VAPID_SUBJECT || 'mailto:planner@example.invalid',
    },
  })
  const r = await fetch(msg.endpoint, {
    method: 'POST',
    headers: msg.headers,
    body: msg.body,
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
  })
  await r.body?.cancel()
  return r.status
}
export function setupPush({
  dir = resolve(import.meta.dirname, '../.push-data'),
  send = dispatch,
  record = () => {},
} = {}) {
  const file = resolve(dir, 'state.json')
  let state,
    push,
    timer,
    busy = false
  const persist = () => {
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    writeFileSync(file + '.tmp', JSON.stringify(state), { mode: 0o600 })
    renameSync(file + '.tmp', file)
  }
  async function load() {
    if (state) return
    push = await import('web-push')
    if (state) return
    if (existsSync(file)) state = JSON.parse(readFileSync(file, 'utf8'))
    else {
      state = { keys: push.generateVAPIDKeys(), devices: {} }
      persist()
    }
  }
  async function tick(now = new Date()) {
    if (busy || (!state && !existsSync(file))) return
    busy = true
    try {
      await load()
      for (const [id, device] of Object.entries(state.devices)) {
        if (state.devices[id] !== device) continue
        const stamp = due(device, now)
        if (!stamp || !providers.test(device.subscription.endpoint)) continue
        if (stamp === 'expired') {
          delete state.devices[id]
          persist()
          continue
        }
        let status
        try {
          status = await send(push, state.keys, device.subscription)
          record({
            event: 'delivery',
            status,
            code: status >= 200 && status < 300 ? 'ok' : 'push-unavailable',
          })
        } catch {
          record({ event: 'delivery', code: 'network' })
          continue
        }
        if (status >= 200 && status < 300) {
          device.sent.push(stamp)
          device.sent.splice(0, Math.max(0, device.sent.length - 12))
        } else if ([410, 404].includes(status) && state.devices[id] === device)
          delete state.devices[id]
        persist()
      }
    } catch {
      record({ event: 'delivery', code: 'push-unavailable' })
    } finally {
      busy = false
    }
  }
  async function handle(req, res, json) {
    const fail = (status) => json(res, status, { error: 'push-unavailable' })
    if (req.headers['sec-fetch-site'] !== 'same-origin') return fail(403)
    try {
      await load()
      if (req.method === 'GET')
        return json(res, 200, { key: state.keys.publicKey })
      const token = req.headers['x-planner-device']
      if (!/^[a-f0-9]{64}$/.test(token)) return fail(403)
      const id = createHash('sha256').update(token).digest('hex')
      if (req.method === 'DELETE') {
        delete state.devices[id]
      } else if (req.method === 'PUT') {
        if (req.headers['content-type'] !== 'application/json') return fail(415)
        let device
        try {
          let raw = ''
          req.setEncoding('utf8')
          for await (const chunk of req.iterator({ destroyOnReturn: false })) {
            raw += chunk
            if (raw.length > 8192) return fail(413)
          }
          device = validate(JSON.parse(raw))
        } catch {
          return fail(400)
        }
        if (!state.devices[id] && Object.keys(state.devices).length >= 32)
          return fail(429)
        state.devices[id] = { ...device, sent: state.devices[id]?.sent || [] }
      } else return fail(405)
      persist()
      return json(res, 200, { ok: true })
    } catch {
      return fail(503)
    }
  }
  return {
    handle,
    tick,
    start() {
      void tick()
      timer = setInterval(() => tick(), 20000).unref()
    },
    stop() {
      clearInterval(timer)
    },
  }
}
