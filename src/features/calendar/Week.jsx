import { contains } from '../../lib/dates.mjs'
import { HistoryEntry } from './History.jsx'
import React from 'react'
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Plus,
} from 'lucide-react'
import { fmt, shift } from '../../lib/planner.mjs'
import { displayGoal, weekday, activities } from '../../lib/routine.mjs'
import { tasksOn } from '../../lib/schedule.mjs'
import './week.css'

const dayName = (k) => fmt(k, { weekday: 'long' })
const label = (k) => fmt(k, { weekday: 'long', month: 'long', day: 'numeric' })
function dateRange(a, b) {
  const first = fmt(a, {
    month: 'short',
    day: 'numeric',
    year: a.slice(0, 4) !== b.slice(0, 4) ? 'numeric' : undefined,
  })
  const last = fmt(b, { dateStyle: 'medium' })
  return (
    first + ' – ' + (a.slice(0, 7) === b.slice(0, 7) ? last.slice(4) : last)
  )
}
function duration(min) {
  if (min < 60) return min + ' min'
  return Math.floor(min / 60) + 'h' + (min % 60 ? ' ' + (min % 60) + 'm' : '')
}
function time(value) {
  if (!value) return 'All day'
  const h = Number(value.slice(0, 2))
  return (h % 12 || 12) + value.slice(2) + (h < 12 ? ' AM' : ' PM')
}

function entries(k, goals, events) {
  const items = events
    .filter((e) => e.day === k)
    .map((event) => ({ event, order: event.time || '' }))
  for (const raw of goals) {
    const goal = displayGoal(raw, k)
    for (const i of tasksOn(goal, k)) {
      const [action, minutes] = goal.steps[i]
      const adjusted = goal.adjustments?.[goal.dates?.[i] || i]
      items.push({
        goal,
        i,
        action: adjusted?.action || action,
        minutes: adjusted?.minutes || minutes,
        done: goal.done[i],
        order: goal.week?.time || '24:00',
      })
    }
  }
  return items.sort((a, b) => a.order.localeCompare(b.order))
}

export default function Week({
  day,
  setDay,
  now,
  goals,
  records = [],
  openRecord,
  events,
  openGoal,
  toggle,
  eventForm,
  viewDay,
}) {
  const monday = shift(day, -weekday(day))
  const days = Array.from({ length: 7 }, (_, i) => {
    const k = shift(monday, i)
    return {
      k,
      notes: records.filter((r) => contains(r, k)),
      items: entries(k, goals, events),
    }
  })
  const all = days.flatMap((d) => d.items)
  const tasks = all.filter((t) => t.goal)
  const appointments = all.length - tasks.length
  const left = tasks.filter((t) => !t.done)
  const count = tasks.length - left.length
  const minutes = left.reduce((sum, t) => sum + Number(t.minutes || 0), 0)

  return (
    <section className="week-view">
      <div className="wk-head">
        <div>
          <h1>
            My <em>week</em>
          </h1>
          <div className="wk-range" aria-live="polite">
            {dateRange(monday, days[6].k)}
          </div>
        </div>
        <div className="wk-nav">
          <button
            aria-label="Previous week"
            onClick={() => setDay(shift(day, -7))}
          >
            <ChevronLeft />
          </button>
          <button onClick={() => setDay(now)}>This week</button>
          <button aria-label="Next week" onClick={() => setDay(shift(day, 7))}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="wk-summary">
        <strong>
          {tasks.length
            ? count + ' of ' + tasks.length + ' steps done'
            : 'No steps planned'}
        </strong>
        <div className="wk-meter" aria-hidden="true">
          <span
            style={{
              width: (tasks.length ? (100 * count) / tasks.length : 0) + '%',
            }}
          />
        </div>
        {minutes > 0 && (
          <span>
            <Clock3 />
            {duration(minutes)} left
          </span>
        )}
        <span>
          <CalendarDays />
          {appointments} {appointments === 1 ? 'event' : 'events'}
        </span>
      </div>
      <div className="wk-book">
        {days.map(({ k, items, notes }) => (
          <section
            className="wk-day"
            data-date={k}
            key={k}
            aria-label={label(k)}
            aria-current={k === now ? 'date' : undefined}
          >
            <button
              className="wk-view"
              aria-label={'View ' + label(k)}
              onClick={() => {
                setDay(k)
                viewDay(k)
              }}
            >
              <span>{Number(k.slice(-2))}</span>
              <div>
                {dayName(k)}
                {k === now && <small>Today</small>}
              </div>
            </button>
            <div className="wk-items">
              {notes.map((record) => (
                <HistoryEntry
                  key={record.id}
                  record={record}
                  open={openRecord}
                />
              ))}
              {!notes.length && items.length === 0 && (
                <button
                  className="wk-free"
                  onClick={() => {
                    setDay(k)
                    viewDay(k)
                  }}
                >
                  Open day <ChevronRight />
                </button>
              )}
              {items.map(({ event, goal, i, action, minutes, done }) =>
                event ? (
                  <button
                    key={'event' + event.id}
                    className="wk-event"
                    onClick={() => {
                      setDay(k)
                      eventForm(event)
                    }}
                  >
                    <CalendarDays />
                    <span>{event.title}</span>
                    <small>{time(event.time)}</small>
                  </button>
                ) : (
                  <div key={goal.id + ':' + i} className="wk-step">
                    <button
                      className="wk-check"
                      role="checkbox"
                      aria-checked={!!done}
                      aria-label={action}
                      onClick={() => toggle(goal, i, k)}
                    >
                      <span>{done && <Check />}</span>
                    </button>
                    <button
                      className="wk-open"
                      onClick={() => {
                        setDay(k)
                        openGoal(goal)
                      }}
                    >
                      <span>
                        <span>{action}</span>
                        <small>
                          {goal.week
                            ? [
                                time(goal.week.time),
                                activities[goal.week.kinds?.[i]],
                                goal.title,
                              ]
                                .filter(Boolean)
                                .join(' · ')
                            : goal.title}
                        </small>
                      </span>
                      {minutes > 0 && <small>{duration(minutes)}</small>}
                    </button>
                  </div>
                ),
              )}
            </div>
            <button
              className="wk-add"
              aria-label={'Add event on ' + label(k)}
              onClick={() => {
                setDay(k)
                eventForm({ day: k })
              }}
            >
              <Plus />
            </button>
          </section>
        ))}
      </div>
    </section>
  )
}
