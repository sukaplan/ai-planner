import { requestPlan, aiMessage } from '../../services/ai.mjs'
import React, { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  Dumbbell,
  Footprints,
  Flower2,
  Check,
  CalendarDays,
  Clock3,
  Sparkles,
} from 'lucide-react'
import { fmt, shift } from '../../lib/planner.mjs'
import {
  activities,
  weekdays,
  weekday,
  countsFor,
  arrange,
  conflicts,
  fallback,
} from '../../lib/routine.mjs'
const icons = [Dumbbell, Footprints, Flower2]
const times = [
  ['Morning', '08:00'],
  ['Midday', '12:00'],
  ['Evening', '18:00'],
]
export default function Workout({
  request,
  events,
  small,
  useAI,
  onSave,
  onCancel,
  onUsage,
}) {
  const { text, start, end, existing } = request
  const defaults = countsFor(text)
  const [page, go] = useState(0),
    [counts, setCounts] = useState(
      () =>
        existing?.week.counts ||
        (start === end
          ? defaults.map((_, i) =>
              Number(i === defaults.findIndex((n) => n > 0)),
            )
          : defaults),
    ),
    [office, setOffice] = useState(existing?.week.office || []),
    [time, setTime] = useState(existing?.week.time || '12:00'),
    [rows, setRows] = useState([]),
    [moves, change] = useState(fallback(small)),
    [loading, wait] = useState(false),
    [source, mark] = useState(''),
    [generated, cache] = useState('')
  const total = counts.reduce((a, b) => a + b, 0)
  const dates = Array.from({ length: 7 }, (_, i) => shift(start, i))
  const dayFor = (d) => dates.find((k) => weekday(k) === d)
  const availableDays = dates.filter((k) => !end || k <= end).length
  const labels = counts.flatMap((c, i) => (c ? [activities[i]] : []))
  async function review() {
    const plan =
      existing &&
      JSON.stringify([counts, office, time]) ===
        JSON.stringify([
          existing.week.counts,
          existing.week.office,
          existing.week.time,
        ])
        ? existing.week.days.map((day, i) => ({
            day,
            kind: existing.week.kinds[i],
          }))
        : arrange({ counts, office, start, time, events, end })
    setRows(plan)
    if (
      useAI &&
      generated !== labels.join() &&
      (!existing || counts.some((n, i) => n && !existing.week.counts[i]))
    ) {
      wait(true)
      try {
        const data = await requestPlan(
          'Build a gentle weekly workout routine',
          small,
          undefined,
          labels,
        )
        const actions = fallback(small)
        labels.forEach((v, i) => {
          actions[activities.indexOf(v)] = data.steps[i]
        })
        change(actions)
        onUsage(data.tokens)
        mark('AI suggestions')
        cache(labels.join())
      } catch (err) {
        change(fallback(small))
        mark(aiMessage(err.message) + ' Showing local suggestions.')
        cache('')
      }
      wait(false)
    }
    go(2)
  }
  function swap(index, day) {
    const next = rows.map((r, i) => ({
      ...r,
      day: i === index ? day : r.day === day ? rows[index].day : r.day,
    }))
    setRows(next.sort((a, b) => dayFor(a.day).localeCompare(dayFor(b.day))))
  }
  function movement(index) {
    const kind = rows[index].kind
    const occurrence = rows
      .slice(0, index)
      .filter((r) => r.kind === kind).length
    const previous =
      existing?.week.kinds.flatMap((k, i) =>
        k === kind ? [existing.steps[i]] : [],
      ) || []
    return previous[occurrence] || moves[kind]
  }
  const finish = () =>
    onSave(
      {
        start,
        end,
        office,
        counts,
        time,
        days: rows.map((r) => r.day),
        kinds: rows.map((r) => r.kind),
      },
      rows.map((_, i) => movement(i)),
      source === 'AI suggestions' || existing?.ai,
    )
  const titles = ['What feels doable', 'When can you', 'How does this']
  return (
    <section className="workbook">
      <div className="between">
        <button
          className="workback"
          disabled={loading}
          onClick={() => (page ? go(page - 1) : onCancel())}
        >
          <ArrowLeft />
          {page ? 'Back' : 'Cancel'}
        </button>
        <span className="eyebrow">Weekly plan · {page + 1} / 3</span>
      </div>
      <div className="workpaper panel">
        <div className="tape" />
        <h1>
          {titles[page]} <em>{['each week?', 'move?', 'week look?'][page]}</em>
        </h1>
        {page === 0 && (
          <>
            <p>
              Choose a mix. One session per day, with short options for busy
              weeks.
            </p>
            {activities.map((name, i) => {
              const Icon = icons[i]
              return (
                <div className="workline" key={name}>
                  <div className={'medal m' + i}>
                    <Icon />
                  </div>
                  <div>
                    <b>{name}</b>
                    <small>
                      {
                        [
                          'Bodyweight or light resistance',
                          'An easy walk',
                          'A gentle flow',
                        ][i]
                      }
                    </small>
                  </div>
                  <div className="counter">
                    <button
                      aria-label={'Remove ' + name}
                      disabled={!counts[i]}
                      onClick={() =>
                        setCounts(counts.map((n, j) => (i === j ? n - 1 : n)))
                      }
                    >
                      <Minus />
                    </button>
                    <strong>{counts[i]}</strong>
                    <button
                      aria-label={'Add ' + name}
                      disabled={total >= availableDays}
                      onClick={() =>
                        setCounts(counts.map((n, j) => (i === j ? n + 1 : n)))
                      }
                    >
                      <Plus />
                    </button>
                  </div>
                </div>
              )
            })}
            {availableDays < total && (
              <p role="status">
                Only {availableDays} days fit this period. Reduce the number of
                sessions to continue.
              </p>
            )}
            <div className="workline summary">
              <Sparkles />
              {total} {total === 1 ? 'session' : 'sessions'} a week ·{' '}
              {7 - total} open {7 - total === 1 ? 'day' : 'days'}
            </div>
          </>
        )}
        {page === 1 && (
          <>
            <h3>Which days are harder for workouts?</h3>
            <p>I’ll try to keep those days free. Skip this if any day works.</p>
            <div className="office">
              {weekdays.map((d, i) => (
                <button
                  key={d}
                  aria-label={d}
                  aria-pressed={office.includes(i)}
                  onClick={() =>
                    setOffice(
                      office.includes(i)
                        ? office.filter((x) => x !== i)
                        : [...office, i],
                    )
                  }
                >
                  {d.slice(0, 3)}
                </button>
              ))}
            </div>
            <h3>What time usually works?</h3>
            <div className="office">
              {times.map(([name, t]) => (
                <button
                  key={name}
                  aria-pressed={time === t}
                  onClick={() => setTime(t)}
                >
                  {name}
                </button>
              ))}
            </div>
            <label className="exact-time">
              <Clock3 /> Session time
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </label>
            <p>You can turn on a reminder 15 minutes before each session.</p>
          </>
        )}
        {page === 2 && (
          <>
            <p>
              {fmt(start)} – {fmt(end && end < dates[6] ? end : dates[6])} ·{' '}
              {time} {source ? ' · ' + source : ''}
            </p>
            {rows.map(({ day, kind }, i) => {
              const Icon = icons[kind],
                k = dayFor(day)
              if (end && k > end) return null
              return (
                <div className="workline preview-line" key={i}>
                  <div className={'medal m' + kind}>
                    <Icon />
                  </div>
                  <div>
                    <b>
                      {activities[kind]} · {movement(i)[1]} min
                    </b>
                    <small>{movement(i)[0]}</small>
                    {office.includes(day) && <small>Less available</small>}
                    {conflicts(events, k, time) && (
                      <small className="warn">Near another event</small>
                    )}
                  </div>
                  <select
                    aria-label={'Day for ' + activities[kind] + ' ' + (i + 1)}
                    value={day}
                    onChange={(e) => swap(i, +e.target.value)}
                  >
                    {dates
                      .filter((d) => !end || d <= end)
                      .map((d) => (
                        <option key={d} value={weekday(d)}>
                          {weekdays[weekday(d)].slice(0, 3)}{' '}
                          {Number(d.slice(-2))}
                        </option>
                      ))}
                  </select>
                </div>
              )
            })}
            <p className="work-repeats">
              <CalendarDays />
              {end && end <= dates[6]
                ? 'Only sessions within your chosen dates are included.'
                : 'Repeats weekly' +
                  (end ? ' through ' + fmt(end, { dateStyle: 'medium' }) : '') +
                  '. Change any day to move or swap sessions.'}
            </p>
          </>
        )}
        <button
          className="primary continue"
          disabled={loading || !total || total > availableDays || !time}
          onClick={page === 0 ? () => go(1) : page === 1 ? review : finish}
        >
          {loading ? 'Planning…' : page === 2 ? 'Save weekly plan' : 'Continue'}
          {page === 2 ? <Check /> : <ArrowRight />}
        </button>
      </div>
    </section>
  )
}
