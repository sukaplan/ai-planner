import React, { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { date, fmt, key, pad, shift } from '../../lib/planner.mjs'
import './when.css'

const tabs = { day: 'Date', month: 'Month', range: 'Date range' }
const months = Array.from({ length: 12 }, (_, i) => pad(i + 1))
const weekdays = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const fullDate = (iso) => fmt(iso, { dateStyle: 'long' })
const shortDate = (iso) => fmt(iso, { dateStyle: 'medium' })
const monthName = (mm) => fmt('2000-' + mm + '-01', { month: 'long' })
const lastDay = (ym) => new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate()

export default function When({ day, value, onSave, onCancel, mode = 'plan' }) {
  const jump = mode === 'jump'
  const initial = value?.day || day || key(new Date())
  const [kind, setKind] = useState(jump ? 'day' : value?.kind || 'day')
  const [visible, setVisible] = useState(initial.slice(0, 7))
  const [start, setStart] = useState(initial)
  const [end, setEnd] = useState(value?.kind === 'range' ? value.end : '')
  const [pickingEnd, setPickingEnd] = useState(false)

  const [year, month] = visible.split('-')
  const low = Math.min(1900, +initial.slice(0, 4))
  const high = Math.max(
    2200,
    +initial.slice(0, 4),
    +(value?.end?.slice(0, 4) || 0),
  )
  const first = visible + '-01'
  const count = lastDay(visible)
  const offset = (date(first).getDay() + 6) % 7
  const range = kind === 'range'
  const whole = kind === 'month'
  const today = key(new Date())

  function browse(ym) {
    setVisible(ym)
    if (!range)
      setStart(ym + '-' + pad(Math.min(+start.slice(-2), lastDay(ym))))
  }

  function changeTab(next) {
    if (next === kind) return
    setKind(next)
    setStart(visible + '-' + pad(Math.min(+start.slice(-2), count)))
    setEnd('')
    setPickingEnd(false)
  }

  function choose(iso) {
    if (range && pickingEnd) {
      setStart(iso < start ? iso : start)
      setEnd(iso < start ? start : iso)
      setPickingEnd(false)
    } else {
      setStart(iso)
      setEnd('')
      setPickingEnd(range)
    }
  }

  function save() {
    if (whole) onSave({ kind, day: first, end: visible + '-' + pad(count) })
    else if (!range || end)
      onSave({ kind, day: start, end: range ? end : start })
  }

  return (
    <div className="when">
      <h2>{jump ? 'Jump to date' : 'Plan ahead'}</h2>
      {!jump && (
        <div className="when-tabs" role="group" aria-label="Planning period">
          {Object.entries(tabs).map(([tab, name]) => (
            <button
              key={tab}
              type="button"
              aria-pressed={kind === tab}
              onClick={() => changeTab(tab)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {range && (
        <div className="when-edges" aria-live="polite">
          <button
            type="button"
            aria-pressed={!pickingEnd}
            onClick={() => {
              setVisible(start.slice(0, 7))
              setPickingEnd(false)
            }}
          >
            <small>Start</small>
            {shortDate(start)}
          </button>
          <button
            type="button"
            aria-pressed={pickingEnd}
            onClick={() => {
              setVisible((end || start).slice(0, 7))
              setPickingEnd(true)
            }}
          >
            <small>End</small>
            {end ? shortDate(end) : 'Choose date'}
          </button>
        </div>
      )}
      <div className="when-nav">
        <button
          type="button"
          aria-label={whole ? 'Previous year' : 'Previous month'}
          disabled={+year === low && (whole || month === '01')}
          onClick={() =>
            browse(
              whole ? +year - 1 + '-' + month : shift(first, -1).slice(0, 7),
            )
          }
        >
          <ChevronLeft />
        </button>
        {!whole && (
          <select
            aria-label="Month"
            value={month}
            onChange={(e) => browse(year + '-' + e.target.value)}
          >
            {months.map((mm) => (
              <option key={mm} value={mm}>
                {monthName(mm)}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label="Year"
          value={year}
          onChange={(e) => browse(e.target.value + '-' + month)}
        >
          {Array.from({ length: high - low + 1 }, (_, i) => (
            <option key={i}>{low + i}</option>
          ))}
        </select>
        <button
          type="button"
          aria-label={whole ? 'Next year' : 'Next month'}
          disabled={+year === high && (whole || month === '12')}
          onClick={() =>
            browse(
              whole ? +year + 1 + '-' + month : shift(first, count).slice(0, 7),
            )
          }
        >
          <ChevronRight />
        </button>
      </div>
      {whole ? (
        <div className="when-months">
          {months.map((mm) => (
            <button
              key={mm}
              type="button"
              aria-pressed={month === mm}
              onClick={() => browse(year + '-' + mm)}
            >
              {monthName(mm)}
            </button>
          ))}
        </div>
      ) : (
        <div className="when-days">
          {weekdays.map((w) => (
            <span key={w}>{w}</span>
          ))}
          {Array.from({ length: count }, (_, i) => {
            const iso = visible + '-' + pad(i + 1)
            const selected = iso === start || (range && iso === end)
            return (
              <button
                key={iso}
                type="button"
                aria-label={fullDate(iso)}
                aria-pressed={selected}
                aria-current={iso === today ? 'date' : undefined}
                className={
                  range && iso > start && iso < end ? 'when-between' : ''
                }
                style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
                onClick={() => choose(iso)}
              >
                {i + 1}
              </button>
            )
          })}
        </div>
      )}
      <div className="when-footer">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="primary"
          disabled={range && !end}
          onClick={save}
        >
          {jump ? 'Go to date' : 'Use dates'}
        </button>
      </div>
    </div>
  )
}
