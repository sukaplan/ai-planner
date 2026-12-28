import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs'
import { resolve } from 'node:path'

const directory = resolve(import.meta.dirname, '../.planner-logs')
const active = 'events.jsonl'
const previous = 'previous.jsonl'
const maxBytes = 128 * 1024

const events = new Set([
  'startup',
  'config',
  'plan',
  'sessions',
  'workout',
  'push',
  'delivery',
  'client',
])
const codes = new Set([
  'ok',
  'ready',
  'no-key',
  'provider-timeout',
  'provider-network',
  'provider-error',
  'invalid-plan',
  'output-truncated',
  'invalid-response',
  'refused',
  'session-count',
  'client-disconnected',
  'failed',
  'network',
  'timeout',
  'invalid-json',
  'invalid-input',
  'too-large',
  'json-required',
  'cross-site',
  'push-unavailable',
  'runtime-error',
  'storage-error',
  'provider-rejected',
  'empty-response',
  'insufficient-quota',
  'provider-limit',
  'invalid-key',
  'model-unavailable',
  'planning-failed',
  'unavailable',
  'limit',
  'method',
  'missing',
])

// Construct a fresh row on both write and read. Never serialize the source object,
// request metadata, provider data, arbitrary strings or exception messages.
function rowFor(entry, time) {
  const { event, code } = entry ?? {}
  if (!events.has(event) || !codes.has(code)) return
  const row = { time, event, code }
  for (const field of ['status', 'upstreamStatus']) {
    const n = entry[field]
    if (Number.isInteger(n) && n >= 100 && n <= 599) row[field] = n
  }
  const ms = entry.durationMs
  if (Number.isFinite(ms) && ms >= 0 && ms <= 3600000)
    row.durationMs = Math.round(ms)
  const id = entry.requestId
  if (typeof id === 'string' && /^[a-f0-9]{12}$/.test(id)) row.requestId = id
  return row
}

function privateDirectory(dir) {
  const stat = lstatSync(dir)
  return stat.isDirectory() && (stat.mode & 0o077) === 0
}

function openLog(path, flags) {
  const fd = openSync(
    path,
    flags | constants.O_NOFOLLOW | constants.O_NONBLOCK,
    0o600,
  )
  try {
    const stat = fstatSync(fd)
    if (stat.isFile() && stat.nlink === 1 && (stat.mode & 0o077) === 0) {
      return { fd, size: stat.size }
    }
  } catch {
    // Ignore inaccessible files. Logging must not interrupt the application.
  }
  closeSync(fd)
}

export function createDiagnostics({ dir = directory } = {}) {
  const path = resolve(dir, active)
  const flags = constants.O_CREAT | constants.O_APPEND | constants.O_WRONLY
  return function record(entry) {
    let file
    try {
      const row = rowFor(entry, new Date().toISOString())
      if (!row) return false
      const line = JSON.stringify(row) + '\n'
      mkdirSync(dir, { mode: 0o700, recursive: true })
      if (!privateDirectory(dir)) return false
      file = openLog(path, flags)
      if (!file) return false
      if (file.size + Buffer.byteLength(line) > maxBytes) {
        closeSync(file.fd)
        file = undefined
        renameSync(path, resolve(dir, previous))
        file = openLog(path, flags)
        if (!file) return false
      }
      writeFileSync(file.fd, line)
      return true
    } catch {
      return false
    } finally {
      if (file) {
        try {
          closeSync(file.fd)
        } catch {
          /* best effort */
        }
      }
    }
  }
}

export function recentDiagnostics({ dir = directory } = {}) {
  const rows = []
  for (const name of [previous, active]) {
    let file
    try {
      if (!privateDirectory(dir)) return []
      file = openLog(resolve(dir, name), constants.O_RDONLY)
      if (!file || file.size > maxBytes) continue
      for (const line of readFileSync(file.fd, 'utf8').split('\n')) {
        if (!line) continue
        try {
          const entry = JSON.parse(line)
          if (
            typeof entry?.time !== 'string' ||
            new Date(entry.time).toISOString() !== entry.time
          )
            continue
          const row = rowFor(entry, entry.time)
          if (row) rows.push(row)
        } catch {
          /* skip malformed or incomplete records */
        }
      }
    } catch {
      /* a rotated file may not exist yet */
    } finally {
      if (file) closeSync(file.fd)
    }
  }
  return rows.slice(-50)
}

if (import.meta.main) {
  const rows = recentDiagnostics()
  if (!rows.length) console.log('No readable diagnostic events yet.')
  for (const row of rows) console.log(JSON.stringify(row))
}
