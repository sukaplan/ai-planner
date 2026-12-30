import React from 'react'
import {
  CalendarCheck,
  Check,
  ChevronRight,
  Feather,
  Flag,
  Flower2,
  Footprints,
  LockKeyhole,
  Repeat2,
  Sprout,
  Star,
  Trophy,
} from 'lucide-react'
import { fmt } from '../../lib/planner.mjs'
import { displayGoal, score } from '../../lib/routine.mjs'
import './progress.css'

const icons = { CalendarCheck, Feather, Flag, Flower2, Footprints, Sprout }

export function Achievement({ reward }) {
  const { badges, level, gain } = reward
  const Icon = icons[badges[0]?.icon] || Trophy
  return (
    <div className="achievement" role="status" aria-atomic="true">
      <span className="achievement-icon">
        <Icon aria-hidden="true" />
      </span>
      <div>
        <small>
          {level ? 'Level ' + level + ' unlocked!' : 'Achievement unlocked'}
          {gain > 0 && ' · +' + gain + ' XP'}
        </small>
        {badges.map((badge) => (
          <strong key={badge.icon}>{badge.title}</strong>
        ))}
      </div>
    </div>
  )
}

// A cut-paper ridge, with the summit carrying the current level.
function Summit() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 450 220"
      fill="none"
      className="pg-art"
    >
      <g stroke="#bcbd8b" strokeWidth="1.6" strokeLinecap="round">
        <path d="M95 93q8-1 13 5q5-8 12-10m15-26q8 0 12 6q2-7 12-9M336 61q9-2 12 6q6-9 13-9" />
        <path d="M22 161q73-45 110-31m219-11q57-33 96-22" opacity=".4" />
      </g>
      <circle cx="274" cy="112" r="66" fill="#bcbd8b" />
      <g stroke="#bcbd8b" strokeWidth="2.1" strokeLinecap="round">
        <path d="M204 87l-10-3m18-13-15-10m26-2-5-6m20-7-9-13m26 7-2-10m42 12 5-15m14 24 3-7m13 15 12-13m-1 24 4-2m5 13 11-4" />
      </g>
      <path fill="#717744" d="M0 219Q98 146 164 143T329 121T450 83v137H0" />
      <path
        fill="#717744"
        d="M50 220Q147 187 201 128Q270 57 323 105T450 161v59Z"
      />
      <path fill="#373d20" d="M0 220Q93 143 198 160T450 110V220Z" />
      <path fill="#373d20" d="M144 220Q258 158 326 146T450 142v78Z" />
      <path
        d="M282 88C284 77 282 48 280 20"
        stroke="#eff1ed"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M281 21C303 29 310 7 333 17L326 28L337 35C314 26 306 47 282 40Z"
        fill="#eff1ed"
      />
      <path
        d="M282 93C218 112 336 128 245 156S244 198 210 220"
        stroke="#eff1ed"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeDasharray="3 8"
      />
      {[
        [407, 148, 1],
        [434, 156, 0.72],
        [379, 156, 0.52],
        [109, 198, 0.6],
        [171, 203, 0.86],
      ].map(([x, y, s]) => (
        <path
          key={x}
          transform={'translate(' + x + ',' + y + ') scale(' + s + ')'}
          fill="#373d20"
          d="M0-82L-12-53H-7L-19-32H-11L-23-8H-3V3H3V-8H23L11-32H19L7-53H12Z"
        />
      ))}
    </svg>
  )
}

function Badge({ badge }) {
  const Icon = icons[badge.icon] || Star
  const State = badge.earned ? Check : LockKeyhole
  return (
    <div className="pg-badge" data-earned={!!badge.earned}>
      <span className="pg-stamp">
        <Icon />
        <span aria-label={badge.earned ? 'Earned' : 'Locked'} role="img">
          <State />
        </span>
      </span>
      <div>
        <strong>{badge.title}</strong>
        <small>{badge.description}</small>
      </div>
    </div>
  )
}

function GoalRow({ goal, openGoal, now }) {
  const { count, total } = score(goal)
  const percent = total ? Math.round((100 * count) / total) : 0
  const finished = total > 0 && count === total
  const weekly = !!goal.week
  const Icon = finished ? Check : weekly ? Repeat2 : Flag
  const status = weekly
    ? goal.week.start > now
      ? 'Starts ' + fmt(goal.week.start)
      : goal.week.end && goal.week.end < now
        ? 'Last week of plan'
        : 'Current training week'
    : finished
      ? 'Complete'
      : ''
  const lifetime = weekly
    ? Object.values(goal.history || {}).filter(Boolean).length
    : 0
  return (
    <button
      className="pg-goal"
      data-finished={finished}
      onClick={() => openGoal(goal)}
    >
      <span className="pg-mark">
        <Icon />
      </span>
      <span className="pg-title">
        {goal.title}
        {status && (
          <small>
            {status}
            {weekly && ' · ' + lifetime + ' logged overall'}
          </small>
        )}
      </span>
      <span className="pg-score">
        <span>
          {count} of {total}{' '}
          {weekly
            ? total === 1
              ? 'session'
              : 'sessions'
            : total === 1
              ? 'step'
              : 'steps'}
        </span>
        <strong>{percent}%</strong>
        <span className="pg-meter">
          <span style={{ width: percent + '%' }} />
        </span>
      </span>
      <ChevronRight />
    </button>
  )
}

export default function Progress({ goals, now, openGoal, stats }) {
  const { xp, level, into, threshold, steps, finished, badges } = stats
  const total = badges.filter((b) => b.earned).length
  return (
    <section className="progress-view">
      <h1>
        My <em>progress</em>
      </h1>
      <div className="pg-level">
        <Summit />
        <div className="pg-level-data">
          <div className="pg-rank">
            <h2>Level {level}</h2>
            <strong>
              <Star fill="currentColor" />
              {xp} XP
            </strong>
          </div>
          <span
            className="pg-meter"
            role="progressbar"
            aria-label="Level progress"
            aria-valuenow={into}
            aria-valuemin={0}
            aria-valuemax={threshold}
          >
            <span style={{ width: (100 * into) / threshold + '%' }} />
          </span>
          <div className="pg-next">
            {threshold - into} XP to level {level + 1}
          </div>
          <div className="pg-counts">
            <span>
              <b>{steps}</b> {steps === 1 ? 'step' : 'steps'} done
            </span>
            <span>
              <b>{finished}</b>{' '}
              {finished === 1 ? 'goal or week' : 'goals or weeks'} finished
            </span>
          </div>
        </div>
      </div>
      <div className="pg-rules">
        +10 XP per step <span>·</span> +25 XP for finishing a goal or workout
        week
      </div>
      <div className="pg-line">
        <h2>All goals</h2>
      </div>
      <div className="pg-goals">
        {goals.map((raw) => (
          <GoalRow
            goal={displayGoal(raw, now)}
            key={raw.id}
            now={now}
            openGoal={openGoal}
          />
        ))}
        {!goals.length && (
          <div className="pg-empty">
            <Flag />
            Add a goal on Today to track it here.
          </div>
        )}
      </div>
      <div className="pg-line">
        <h2>Achievements</h2>
        <span>
          {total} of {badges.length} earned
        </span>
      </div>
      <div className="pg-badges">
        {badges.map((badge) => (
          <Badge key={badge.title} badge={badge} />
        ))}
      </div>
    </section>
  )
}
