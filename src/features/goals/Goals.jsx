import React from 'react'
import { Check, Pencil, Star, Trash2 } from 'lucide-react'
import { slotLabel } from '../../lib/dates.mjs'
import { stepDay, taskTime } from '../../lib/schedule.mjs'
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
          time = taskTime(a, i),
          kind = activities[a.week?.kinds?.[i]]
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
                <small>
                  {fmt(stepDay(a, i), {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                  {kind && ' · ' + kind}
                </small>
                {time && (
                  <small>{slotLabel(time, reduction?.minutes || mins)}</small>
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

export function TaskEditor({ goal, draft, edit, onSave, onDelete }) {
  const change = (field) => (e) => edit({ ...draft, [field]: e.target.value })
  return (
    <form
      className="task-editor"
      onSubmit={(e) => {
        e.preventDefault()
        if (draft.title.trim()) onSave()
      }}
    >
      <h2>Edit step</h2>
      {goal.week ? (
        <p>
          {fmt(goal.dates[draft.index])} · Time and status apply to this date
          only.
        </p>
      ) : (
        <label>
          Task date
          <input
            type="date"
            required
            value={draft.day}
            onChange={change('day')}
          />
        </label>
      )}
      <div className="task-time">
        <label>
          Start time · optional
          <input type="time" value={draft.time} onChange={change('time')} />
        </label>
        {draft.time && (
          <button type="button" onClick={() => edit({ ...draft, time: '' })}>
            Clear time
          </button>
        )}
      </div>
      {!goal.done[draft.index] && (
        <label className="task-progress">
          <input
            type="checkbox"
            checked={draft.inProgress}
            onChange={(e) => edit({ ...draft, inProgress: e.target.checked })}
          />
          In progress
        </label>
      )}
      {goal.week && <p>Action and minutes apply to this weekday every week.</p>}
      <label>
        Action
        <input
          required
          value={draft.title}
          maxLength={180}
          onChange={change('title')}
        />
      </label>
      <label>
        Minutes
        <input
          type="number"
          min="1"
          max="180"
          required
          value={draft.minutes}
          onChange={change('minutes')}
        />
      </label>
      <button className="primary">Save step</button>
      <button type="button" className="task-delete" onClick={onDelete}>
        <Trash2 /> Delete task
      </button>
    </form>
  )
}
