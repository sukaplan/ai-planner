import { requestJSON } from '../../services/apiClient.mjs'
import React, { useState, useEffect } from 'react'
import { Bell } from 'lucide-react'
import { key } from '../../lib/planner.mjs'
import './reminder.css'

const storage = 'planner-push-token'
const supported =
  window.isSecureContext &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window
let pending = Promise.resolve(),
  current = [],
  failed = false,
  last = ''
const events = new EventTarget()
const tip =
  'Couldn’t sync. Keep the server running with web-push installed, then retry.'

async function request(token, method, data) {
  return requestJSON('push', '/api/push', {
    method,
    signal: AbortSignal.timeout(12000),
    redirect: 'error',
    headers: { 'Content-Type': 'application/json', 'X-Planner-Device': token },
    body: data ? JSON.stringify(data) : undefined,
  })
}
async function update(goals, enable) {
  let token = localStorage.getItem(storage)
  const today = key(new Date())
  const plans = goals
    .filter(
      (g) =>
        g.week &&
        g.reminder &&
        g.done !== true &&
        !g.paused &&
        (!g.week.end || g.week.end >= today),
    )
    .map(({ week: { start, end, time, days }, history }) => ({
      start,
      end,
      time,
      days,
      skip: Object.keys(history || {})
        .filter((d) => d >= today && history[d])
        .sort()
        .slice(0, 30),
    }))
  if (!plans.length) {
    if (!token) return
    await request(token, 'DELETE')
    localStorage.removeItem(storage)
    last = ''
    const reg = await navigator.serviceWorker?.getRegistration()
    const sub = await reg?.pushManager?.getSubscription()
    await sub?.unsubscribe()
    return
  }
  if (!supported || Notification.permission !== 'granted') {
    if (token) {
      await request(token, 'DELETE')
      localStorage.removeItem(storage)
      last = ''
    }
    throw Error()
  }
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const signature = JSON.stringify({ zone, plans })
  if (!enable && signature === last && token) return
  if (!token && !enable) throw Error()
  const { key: appKey } = await request('', 'GET')
  await navigator.serviceWorker.register('/push-worker.js')
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_, reject) => setTimeout(() => reject(Error()), 12000)),
  ])
  let subscription = await reg.pushManager.getSubscription()
  const oldKey = subscription?.options?.applicationServerKey
  if (
    oldKey &&
    btoa(String.fromCharCode(...new Uint8Array(oldKey)))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '') !== appKey
  ) {
    if (!enable) throw Error()
    await subscription.unsubscribe()
    subscription = null
  }
  if (!subscription && enable)
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: appKey,
    })
  if (!subscription) throw Error()
  if (!token) {
    token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('')
    localStorage.setItem(storage, token)
  }
  await request(token, 'PUT', { subscription, zone, plans })
  last = signature
}
export function syncReminders(goals, enable = false) {
  current = goals
  const next = pending
    .then(() => update(goals, enable))
    .then(
      () => true,
      () => false,
    )
  pending = next.then((ok) => {
    failed = !ok
    events.dispatchEvent(new Event('sync'))
  })
  return next
}

export default function Reminder({ goal, onChange }) {
  const [busy, setBusy] = useState(false),
    [message, say] = useState(''),
    [problem, setProblem] = useState(failed)
  useEffect(() => {
    const refresh = () => setProblem(failed)
    events.addEventListener('sync', refresh)
    return () => events.removeEventListener('sync', refresh)
  }, [])
  const on = !!goal.reminder
  const expired = goal.week.end && goal.week.end < key(new Date())
  if (expired && !on) return null
  const blocked = supported && Notification.permission === 'denied'
  async function toggle(enable) {
    setBusy(true)
    say('')
    try {
      if (enable && (await Notification.requestPermission()) !== 'granted') {
        say('Allow notifications in your browser settings to continue.')
        return
      }
      const next = [
        ...current.filter((g) => g.id !== goal.id),
        { ...goal, reminder: enable },
      ]
      const before = current
      if (!(await syncReminders(next, enable))) {
        if (current === next) current = before
        say(tip)
        return
      }
      onChange(enable)
    } catch {
      say(tip)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="workout-push">
      <div>
        <Bell />
        <strong>Workout reminders</strong>
        {(supported || on) && (
          <button
            type="button"
            disabled={busy || (!on && blocked)}
            onClick={() => toggle(!on)}
          >
            {busy ? 'Saving…' : on ? 'Turn off' : 'Enable'}
          </button>
        )}
      </div>
      <p role="status">
        {message ||
          (!supported
            ? 'Use HTTPS or localhost in a push-capable browser. On iPhone, add the HTTPS app to your Home Screen and open it there.'
            : blocked
              ? 'Notifications are blocked in browser settings.'
              : on && problem
                ? tip
                : on
                  ? 'On for this device, 15 minutes before ' +
                    goal.week.time +
                    '. The planner server must stay awake.'
                  : '15 minutes before each workout. The server saves your schedule, time zone, subscription and dates to skip for completed sessions.')}
      </p>
      {on && problem && supported && !blocked && (
        <button type="button" disabled={busy} onClick={() => toggle(true)}>
          Reconnect
        </button>
      )}
    </section>
  )
}
