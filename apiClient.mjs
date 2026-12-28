import { recordClient, safeClientCode } from './clientLog.mjs'

// Never pass a request, response, URL or exception to either diagnostic store.
export async function requestJSON(
  event,
  path,
  options = {},
  validate = () => true,
) {
  let status,
    requestId,
    code = 'network'
  try {
    const response = await fetch(path, {
      signal: AbortSignal.timeout(22000),
      ...options,
      redirect: 'error',
    })
    status = response.status
    const ref = response.headers.get('X-Planner-Ref')
    if (ref && /^[0-9a-f]{12}$/.test(ref)) requestId = ref
    code = 'invalid-response'
    const data = await response.json()
    if (!response.ok) {
      code = safeClientCode(data?.error)
      if (code === 'ok' || code === 'ready') code = 'failed'
      throw Error()
    }
    if (!validate(data)) throw Error()
    code = event === 'config' ? (data.available ? 'ready' : 'no-key') : 'ok'
    return data
  } catch (error) {
    if (error?.name === 'TimeoutError') code = 'timeout'
    const safe = new Error(code)
    safe.requestId = requestId
    throw safe
  } finally {
    recordClient({ event, status, requestId, code })
  }
}
