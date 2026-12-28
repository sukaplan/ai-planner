import React, { useState, useEffect } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Flag } from 'lucide-react'
import { date, fmt, key, shift } from '../../lib/planner.mjs'
import { displayGoal } from '../../lib/routine.mjs'
import { tasksOn } from '../../lib/schedule.mjs'
import { contains, monthName, labelWindow } from '../../lib/dates.mjs'

const plannedOn = (a, k) => tasksOn(displayGoal(a, k), k).length > 0
export default function Calendar({
  overview,
  day,
  setDay,
  records = [],
  events,
  now,
  active,
  jump,
  openGoal,
}) {
  const [month, set] = useState(day.slice(0, 7))
  useEffect(() => set(day.slice(0, 7)), [day])
  const first = month + '-01',
    offset = (date(first).getDay() + 6) % 7
  function move(i) {
    let d = date(first)
    d.setMonth(d.getMonth() + i)
    set(key(d).slice(0, 7))
  }
  const count = new Date(+month.slice(0, 4), +month.slice(5), 0).getDate()
  const periods = active.filter(
    (a) =>
      a.window &&
      a.window.kind !== 'day' &&
      a.window.day.slice(0, 7) <= month &&
      a.window.end.slice(0, 7) >= month,
  )
  return (
    <section className="calendar panel">
      <div className="between">
        <h3>
          <button
            className="month-link"
            aria-label="Choose month and year"
            onClick={() => jump(first)}
          >
            {monthName(first)}
            <ChevronDown />
          </button>
        </h3>
        <div className="row">
          <button aria-label="Previous month" onClick={() => move(-1)}>
            <ChevronLeft />
          </button>
          <button aria-label="Next month" onClick={() => move(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="days">
        {'MTWTFSS'.split('').map((x, i) => (
          <b key={i}>{x}</b>
        ))}
        {Array.from({ length: Math.ceil((offset + count) / 7) * 7 }, (_, i) => {
          let k = shift(first, i - offset)
          return (
            <button
              key={k}
              aria-label={fmt(k, { dateStyle: 'long' })}
              aria-pressed={day === k}
              onClick={() => setDay(k)}
              className={
                (day === k ? 'selected ' : '') +
                (k === now ? 'current ' : '') +
                (k.slice(0, 7) !== month ? 'dim' : '')
              }
            >
              {date(k).getDate()}
              {(events.some((e) => e.day === k) ||
                records.some((r) => contains(r, k))) && <i />}
              {active.some((a) => plannedOn(a, k)) && (
                <span className="plan-dot" />
              )}
            </button>
          )
        })}
      </div>
      {overview &&
        periods.map((a) => (
          <button className="month-item" key={a.id} onClick={() => openGoal(a)}>
            <Flag />
            <span>
              {a.title}
              <small>{labelWindow(a.window)}</small>
            </span>
            <ChevronRight />
          </button>
        ))}
    </section>
  )
}
