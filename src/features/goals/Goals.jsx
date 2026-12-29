import React from 'react'
import { Check, Pencil, Star } from 'lucide-react'
import { stepDay } from '../../lib/schedule.mjs'
import { fmt } from '../../lib/planner.mjs'
import { activities, score, slots } from '../../lib/routine.mjs'
import './goals.css'
export function Meter({ goal }) {
  const { total, count } = score(goal),
    pct = total ? Math.round((count * 100) / total) : 0
  return (
    <span className="meter">
      <span
        className="rail"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total || 1}
        aria-valuenow={count}
        aria-label={goal.title + ' progress'}
      >
        <span style={{ width: pct + '%' }} />
      </span>
      <span>
        {count} of {total} {goal.week ? 'sessions' : 'steps'}
      </span>
      <b>{pct}%</b>
    </span>
  )
}
export function Checklist({ goal: a, onToggle, onEdit }) {
  return (
    <div className="checklist">
      {slots(a).map((i) => {
        const [label, mins] = a.steps[i],
          day = a.dates?.[i],
          kind = a.week && activities[a.week.kinds[i]]
        const reduction = a.adjustments?.[day || i]
        return (
          <div
            className={'checkline ' + (a.done[i] ? 'achieved' : '')}
            key={(day || i) + a.id}
          >
            <label>
              <input
                type="checkbox"
                aria-label={
                  (reduction?.action || label) + (day ? ' · ' + fmt(day) : '')
                }
                checked={!!a.done[i]}
                onChange={() => onToggle(a, i)}
              />
              <span className="tick">{a.done[i] && <Check />}</span>
              <span className="actionText">
                {day && (
                  <small>
                    {fmt(day, {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    })}{' '}
                    {a.week.time && ' · ' + a.week.time}{kind && ' · ' + kind}
                  </small>
                )}
                {!day && (
                  <small>
                    {fmt(stepDay(a, i), {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </small>
                )}
                <span>{reduction?.action || label}</span>
                {reduction && <small>{reduction.cue}</small>}
              </span>
              <span className="estimate">
                {a.done[i] ? (
                  <Star fill="currentColor" />
                ) : (
                  (reduction?.minutes || mins) + ' min'
                )}
              </span>
            </label>
            {onEdit && (
              <button aria-label={'Edit ' + label} onClick={() => onEdit(a, i)}>
                <Pencil />
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
