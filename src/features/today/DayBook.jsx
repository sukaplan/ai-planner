import React, { useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Trophy,
  GraduationCap,
  Dumbbell,
  BriefcaseBusiness,
  House,
  Palette,
  Wallet,
  ChevronRight,
  Check,
  Star,
  Sun,
  CalendarPlus,
  Pencil,
  Plus,
  Sparkles,
} from 'lucide-react'
import { fmt, id, goal, localPlan, shift, tiny } from '../../lib/planner.mjs'
import { activities } from '../../lib/routine.mjs'
import { dayRows } from '../../lib/schedule.mjs'
import { aiMessage, requestPlan, replaceable } from '../../services/ai.mjs'
import './daybook.css'
import { planningDates } from '../../lib/planningDates.mjs'
import { today, slotLabel } from '../../lib/dates.mjs'

const presets = [
  ['Health', 'Weekly workouts', Dumbbell, 'Weekly workouts'],
  ['Career', 'Apply for a new role', BriefcaseBusiness, 'Job applications'],
  ['Learning', 'Learn a language', GraduationCap, 'Learn a language'],
  ['Home', 'Declutter a room', House, 'Declutter a room'],
  ['Creativity', 'Practice drawing', Palette, 'Practice drawing'],
  ['Finances', 'Plan a monthly budget', Wallet, 'Monthly budget'],
]
export function Shortcuts({
  priorities = [],
  expanded,
  onExpand,
  start,
  disabled,
}) {
  const selected = [...new Set(priorities)]
    .map((area) => presets.find(([category]) => category === area))
    .filter(Boolean)
  const others = presets.filter((preset) => !selected.includes(preset))
  const canExpand = selected.length > 0 && others.length > 0
  const order = canExpand && !expanded ? selected : [...selected, ...others]
  return (
    <section className="starters-box">
      <div className="between">
        <h2>Quick start</h2>
        {canExpand && (
          <button
            className="quick-toggle"
            type="button"
            aria-expanded={expanded}
            aria-controls="quick-starts"
            onClick={() => onExpand(!expanded)}
          >
            {expanded ? 'My picks' : 'Show all'}
          </button>
        )}
      </div>
      <div className="quick-grid" id="quick-starts">
        {order.map(([category, title, Icon, label]) => (
          <button
            key={title}
            aria-label={label}
            title={title}
            disabled={disabled}
            onClick={() => start({ category, title, Icon })}
          >
            <span className="tile-art">
              <Icon />
            </span>
            {label}
          </button>
        ))}
      </div>
    </section>
  )
}
const languageSessions = {
  Intermediate: [
    [
      'Tell a story about yesterday in five sentences',
      10,
      'Say where you went yesterday',
    ],
    [
      'Listen to a short clip and paraphrase two ideas',
      15,
      'Repeat the first sentence',
    ],
    [
      'Write a reply to an invitation and suggest another time',
      10,
      'Write a greeting',
    ],
    [
      'Retell yesterday’s story using three new expressions',
      15,
      'Say one new expression',
    ],
  ],
  Advanced: [
    [
      'Summarize a short editorial and challenge one claim aloud',
      15,
      'Identify the main claim',
    ],
    [
      'Argue both sides of the issue without notes',
      15,
      'Give one counterargument',
    ],
    [
      'Rewrite your argument for a friend and a colleague',
      15,
      'Rephrase one sentence informally',
    ],
    [
      'Record a short rebuttal and refine two expressions',
      15,
      'Record your opening sentence',
    ],
  ],
}

export function Prepare({
  preset,
  day,
  window: selectedPeriod,
  onCancel,
  onSave,
  small,
  available,
  ai,
  onUsage,
}) {
  const dates = planningDates(day, selectedPeriod, today())
  const period = dates.window
  const choices = localPlan(preset.title)
  const isLanguage = preset.category === 'Learning'
  const [language, setLanguage] = useState('')
  const [level, setLevel] = useState('Beginner')
  const [customTitle, rename] = useState(null)
  const title =
    customTitle ??
    (language.trim() ? 'Learn ' + language.trim() : choices.title)
  const [draft, change] = useState(null)
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const [ref, setRef] = useState('')
  const [generated, mark] = useState(false)
  const review = useRef(null)
  const local = (isLanguage && languageSessions[level]) || choices.steps
  const steps =
    draft ??
    local.map(([text, min, backup], i) => ({
      text,
      min: small ? Math.min(5, min) : min,
      backup,
      key: i,
    }))
  const [cadence, set] = useState(period ? 'selected' : 'spread')
  const Icon = preset.Icon
  const start = dates.day
  const canGenerate = available && !draft && !error
  const auto = ai && canGenerate
  const invalid = !title.trim() || steps.some((s) => !s.text.trim())
  const needsLanguage = isLanguage && !language.trim()
  async function generate() {
    if (busy || !available || draft || invalid || needsLanguage) return
    wait(true)
    const text = isLanguage
      ? [title.trim(), customTitle && language.trim(), level + ' level']
          .filter(Boolean)
          .join(' · ')
      : title.trim()
    try {
      const plan = await requestPlan(text, small, Math.min(4, steps.length))
      onUsage(plan.tokens)
      change(
        plan.steps.map(([text, min, backup], key) => ({
          text,
          min,
          backup,
          key,
        })),
      )
      mark(true)
      fail('')
      setRef('')
    } catch (e) {
      fail(e.message || 'unavailable')
      setRef(e.requestId || '')
    } finally {
      wait(false)
      review.current?.scrollIntoView({ block: 'start' })
    }
  }
  function update(index, text) {
    change(
      steps.map((s, i) =>
        i === index ? { ...s, text, backup: tiny(text) } : s,
      ),
    )
  }
  function save(e) {
    e.preventDefault()
    if (busy || invalid) return
    if (auto && e.nativeEvent.submitter?.value !== 'local') return generate()
    const result = goal(
      title.trim(),
      steps.map((s) => [s.text.trim(), s.min, s.backup]),
      start,
    )
    result.category = preset.category
    result.startedOn = dates.startedOn
    result.ai = generated
    if (error) result.aiError = error
    result.done = steps.map(() => false)
    if (cadence === 'selected') result.window = period
    if (cadence === 'today')
      result.window = { kind: 'day', day: start, end: start }
    if (cadence === 'spread')
      result.window = {
        kind: 'range',
        day: start,
        end: shift(start, steps.length - 1),
      }
    onSave(result)
  }
  return (
    <section className="workbook prep">
      <button className="workback" onClick={onCancel}>
        <ArrowLeft />
        Back
      </button>
      <form onSubmit={save} className="panel workpaper" aria-busy={busy}>
        <div className="tape" />
        <div className="eyebrow">
          <Icon />
          {preset.category}
        </div>
        <h1>Plan your goal</h1>
        {dates.startedOn && (
          <p>
            Started {fmt(dates.startedOn)}. New tasks begin {fmt(start)}.
          </p>
        )}
        {isLanguage && (
          <div className="prep-language">
            <label>
              Language
              <input
                name="language"
                placeholder="e.g. Spanish"
                value={language}
                maxLength={48}
                disabled={busy || generated}
                onChange={(e) => setLanguage(e.target.value)}
              />
            </label>
            <label>
              Level
              <select
                value={level}
                disabled={busy || generated}
                onChange={(e) => setLevel(e.target.value)}
              >
                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </label>
          </div>
        )}
        <label>
          Goal
          <input
            required
            disabled={busy}
            maxLength={110}
            value={title}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <h3 ref={review}>{generated ? 'Review AI steps' : 'Steps'}</h3>
        {!available && !error && (
          <p className="prep-error">
            {ai ? 'Using local steps until AI connects.' : 'Using local steps.'}
          </p>
        )}
        {error && (
          <div role="alert" className="prep-error">
            {aiMessage(error)} You can save these local steps.
            <div className="prep-diagnostics">
              <small>Settings → Application logs{ref && ' · Ref ' + ref}</small>
              {available && !draft && (
                <button
                  type="button"
                  disabled={busy || invalid || needsLanguage}
                  onClick={generate}
                >
                  {busy ? 'Planning…' : 'Retry AI'}
                </button>
              )}
            </div>
          </div>
        )}
        {canGenerate && (
          <div className="prep-consent">
            <small>
              {needsLanguage ? (
                'Enter a language to generate a plan with AI.'
              ) : (
                <>
                  OpenAI gets your goal{isLanguage ? ', language, level' : ''},
                  step size and session count. API charges may apply.
                </>
              )}
            </small>
            {!auto && (
              <button
                className="suggest-steps"
                type="button"
                disabled={busy || invalid || needsLanguage}
                onClick={generate}
              >
                <Sparkles />
                {busy ? 'Generating…' : 'Generate with AI'}
              </button>
            )}
          </div>
        )}
        {steps.map((s, i) => (
          <div className="prep-step" key={s.key}>
            <span>{i + 1}</span>
            <textarea
              rows={2}
              aria-label={'Step ' + (i + 1)}
              disabled={busy}
              required
              maxLength={140}
              value={s.text}
              onChange={(e) => update(i, e.target.value)}
            />
            <button
              type="button"
              aria-label={'Remove step ' + (i + 1)}
              disabled={busy || steps.length === 1}
              onClick={() => change(steps.filter((row) => row !== s))}
            >
              ×
            </button>
          </div>
        ))}
        {steps.length < 10 && (
          <button
            type="button"
            className="extra-step"
            disabled={busy}
            onClick={() => change([...steps, { text: '', min: 5, key: id() }])}
          >
            <Plus />
            Add a step
          </button>
        )}
        <label>
          Schedule
          <select value={cadence} onChange={(e) => set(e.target.value)}>
            {period && (
              <option value="selected">
                Use selected dates · {fmt(start)} – {fmt(period.end)}
              </option>
            )}
            <option value="spread">One step a day from {fmt(start)}</option>
            <option value="today">All on {fmt(start)}</option>
          </select>
        </label>
        <button
          className="primary continue"
          disabled={busy || invalid || (auto && needsLanguage)}
        >
          {busy ? 'Generating…' : auto ? 'Generate with AI' : 'Save plan'}{' '}
          <ArrowRight />
        </button>
        {auto && (
          <button
            type="submit"
            value="local"
            className="local-save"
            disabled={busy || invalid}
          >
            Save without AI
          </button>
        )}
      </form>
    </section>
  )
}

export function Level({ stats, open }) {
  return (
    <button
      className="scenic"
      onClick={open}
      aria-label={
        'Open progress, level ' + stats.level + ', ' + stats.xp + ' XP'
      }
    >
      <div>
        <span className="level-top">
          <Trophy /> Level {stats.level}
        </span>
        <strong>{stats.xp} XP</strong>
        <span className="xp-rail">
          <span style={{ width: (stats.into / stats.threshold) * 100 + '%' }} />
        </span>
        <span>
          {stats.threshold - stats.into} XP to level {stats.level + 1}
        </span>
      </div>
    </button>
  )
}

export function DayTasks({
  dayRecords = [],
  goals,
  day,
  now,
  toggle,
  onEdit,
  openGoal,
  openAI,
  viewWeek,
  events,
  eventForm,
  timeLabel,
}) {
  const rows = dayRows(goals, day)
  const labels = {
    active: 'In progress',
    todo: 'To do',
    done: 'Completed',
  }
  const seen = new Set()
  const done = rows.filter(({ a, i }) => a.done[i]).length
  return (
    <>
      <section className="day-list panel">
        <div className="between">
          <h2>{day === now ? 'Today’s tasks' : 'Tasks for ' + fmt(day)}</h2>
          <button className="see-week" onClick={viewWeek}>
            View week
            <ChevronRight />
          </button>
        </div>
        {dayRecords}
        {rows.length > 0 ? (
          <>
            <div className="daily-status">
              <span
                role="progressbar"
                aria-label="Daily tasks"
                aria-valuenow={done}
                aria-valuemin={0}
                aria-valuemax={rows.length}
              >
                <i style={{ width: (done / rows.length) * 100 + '%' }} />
              </span>
              <b>
                {done} / {rows.length} done
              </b>
            </div>
            {rows.map(({ a, i, time, status }, index) => {
              const first = !seen.has(a.id)
              seen.add(a.id)
              const adjusted = a.adjustments?.[a.dates?.[i] || i]
              const text = adjusted?.action || a.steps[i][0]
              return (
                <React.Fragment key={a.id + ':' + i}>
                  {rows[index - 1]?.status !== status && (
                    <h3 className="task-group">{labels[status]}</h3>
                  )}
                  <div className={'task-line ' + (a.done[i] ? 'checked' : '')}>
                    <label>
                      <input
                        type="checkbox"
                        checked={a.done[i]}
                        aria-label={text}
                        onChange={() => toggle(a, i)}
                      />
                      <span className="mark">{a.done[i] && <Check />}</span>
                      <span>
                        {text}
                        <small>
                          {time &&
                            slotLabel(
                              time,
                              adjusted?.minutes || a.steps[i][1],
                            ) + ' · '}
                          {activities[a.week?.kinds?.[i]] || a.title} ·{' '}
                          {adjusted?.minutes || a.steps[i][1]} min
                        </small>
                        {adjusted && <small>{adjusted.cue}</small>}
                      </span>
                    </label>
                    {!a.archived && (
                      <button
                        className="task-edit"
                        aria-label={'Edit ' + text}
                        onClick={() => onEdit(a, i)}
                      >
                        <Pencil />
                      </button>
                    )}
                    <button
                      title="View plan"
                      aria-label={'View plan for ' + a.title}
                      onClick={() => openGoal(a)}
                    >
                      <span className="points">
                        {a.done[i] ? <Star fill="currentColor" /> : '+10 XP'}
                      </span>
                      <ChevronRight />
                    </button>
                  </div>
                  {first &&
                    (a.offerAI || a.aiError) &&
                    !a.ai &&
                    replaceable(a).length > 0 && (
                      <div className="local-source">
                        <span>
                          {a.aiError ? aiMessage(a.aiError) : 'Local plan'}
                        </span>
                        <button type="button" onClick={() => openAI(a)}>
                          <Sparkles />
                          Plan with AI
                        </button>
                      </div>
                    )}
                </React.Fragment>
              )
            })}
            {done === rows.length && (
              <div className="day-won">
                <Star />
                All {done === 1 ? 'done for the day' : done + ' tasks complete'}
                !
              </div>
            )}
          </>
        ) : dayRecords.length ? null : (
          <div className="today-free">
            <span>
              <Sun />
            </span>
            <div>
              <b>No tasks planned</b>
              <small>Pick a quick start or add your own task above.</small>
            </div>
          </div>
        )}
      </section>
      <section className="agenda day-events">
        <div className="between">
          <h2>Appointments</h2>
          <button
            aria-label="Add event"
            className="add"
            onClick={() => eventForm()}
          >
            <Plus />
          </button>
        </div>
        {events.map((e, i) => (
          <button className="event" key={e.id} onClick={() => eventForm(e)}>
            <span>{timeLabel(e.time)}</span>
            <i className={'line c' + (i % 3)} />
            <strong>{e.title}</strong>
            <ChevronRight />
          </button>
        ))}
        {!events.length && (
          <button className="empty-appt" onClick={() => eventForm()}>
            <CalendarPlus />
            Add an appointment
          </button>
        )}
      </section>
    </>
  )
}
