import React, { useState, useEffect, useId } from 'react'
import { ChevronDown, ScrollText } from 'lucide-react'
import {
  readClientLogs,
  clearClientLogs,
  subscribeClientLogs,
} from '../../services/clientLog.mjs'
import './diagnostics.css'

const labels = {
  plan: 'AI plan',
  sessions: 'Daily sessions',
  workout: 'Workout plan',
  config: 'AI connection',
  push: 'Reminders',
  storage: 'Browser storage',
  app: 'Planner',
}
const timestamp = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

function RecentEvents() {
  const [rows, setRows] = useState(readClientLogs)
  useEffect(() => subscribeClientLogs(() => setRows(readClientLogs())), [])
  return (
    <div className="app-log-body">
      <div className="app-log-tools">
        <span>Last 30 events in this tab</span>
        {rows.length > 0 && (
          <button type="button" onClick={clearClientLogs}>
            Clear logs
          </button>
        )}
      </div>
      {rows.length ? (
        <ol aria-label="Recent events" tabIndex={0}>
          {rows.map(({ time, event, code, requestId, status }, i) => (
            <li key={time + '-' + i}>
              <div>
                <strong>{labels[event]}</strong>
                <time dateTime={new Date(time).toISOString()}>
                  {timestamp.format(time)}
                </time>
              </div>
              <div>
                <code
                  className={
                    ['ok', 'ready'].includes(code) ? 'log-ok' : 'log-warning'
                  }
                >
                  {code}
                </code>
                {status && <span>HTTP {status}</span>}
              </div>
              {requestId && (
                <div>
                  Ref <code>{requestId}</code>
                </div>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p role="status">No events in this tab.</p>
      )}
    </div>
  )
}
export default function Diagnostics() {
  const [open, toggle] = useState(false)
  const id = useId()
  return (
    <div className="app-log">
      <button
        className="option"
        aria-expanded={open}
        aria-controls={id}
        type="button"
        onClick={() => toggle((v) => !v)}
      >
        <ScrollText aria-hidden="true" />
        <span>Application logs</span>
        <ChevronDown aria-hidden="true" />
      </button>
      <div id={id} hidden={!open}>
        {open && <RecentEvents />}
      </div>
    </div>
  )
}
