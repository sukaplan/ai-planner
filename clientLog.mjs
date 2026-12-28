// Store only a fixed vocabulary. Never keep a response, thrown message,
// request, model content or arbitrary field, even in temporary memory.
const storageKey = 'planner-diagnostics-v1'
const maxRecords = 30
const actions = new Set([
  'plan',
  'sessions',
  'workout',
  'config',
  'push',
  'storage',
  'app',
])
const outcomes = new Set([
  'ok',
  'ready',
  'no-key',
  'insufficient-quota',
  'provider-limit',
  'invalid-key',
  'model-unavailable',
  'planning-failed',
  'unavailable',
  'cross-site',
  'json-required',
  'too-large',
  'invalid-json',
  'invalid-input',
  'limit',
  'method',
  'missing',
  'push-unavailable',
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
  'runtime-error',
  'storage-error',
  'provider-rejected',
  'empty-response',
])
export const safeClientCode = (value) =>
  outcomes.has(value) ? value : 'failed'

function sanitize(row, time) {
  if (
    !actions.has(row?.event) ||
    !Number.isSafeInteger(time) ||
    time < 0 ||
    time > 8640000000000000
  )
    return null
  const result = { time, event: row.event, code: safeClientCode(row.code) }
  if (Number.isInteger(row.status) && row.status >= 100 && row.status <= 599)
    result.status = row.status
  if (typeof row.requestId === 'string' && /^[a-f0-9]{12}$/.test(row.requestId))
    result.requestId = row.requestId
  return result
}

const listeners = new Set()
let fallback = null
export function readClientLogs() {
  if (fallback) return fallback.map((row) => ({ ...row }))
  try {
    const raw = sessionStorage.getItem(storageKey)
    if (!raw || raw.length > 8192) return []
    const rows = JSON.parse(raw)
    if (!Array.isArray(rows)) return []
    return rows
      .slice(0, maxRecords)
      .map((row) => sanitize(row, row?.time))
      .filter(Boolean)
  } catch {
    return []
  }
}
function write(rows) {
  try {
    if (rows.length) sessionStorage.setItem(storageKey, JSON.stringify(rows))
    else sessionStorage.removeItem(storageKey)
    fallback = null
  } catch {
    // Storage might be unavailable or full. Keep the same limit in memory.
    fallback = rows
    try {
      sessionStorage.removeItem(storageKey)
    } catch {
      /* blocked */
    }
  }
  for (const refresh of listeners) refresh()
}
export function recordClient(input) {
  const row = sanitize(input, Date.now())
  if (row) write([row, ...readClientLogs().slice(0, maxRecords - 1)])
}
export function clearClientLogs() {
  write([])
}
export function subscribeClientLogs(refresh) {
  listeners.add(refresh)
  return () => listeners.delete(refresh)
}
