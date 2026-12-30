import Diagnostics from './features/profile/Diagnostics.jsx'
import { repeatingWeek } from './lib/repeating.mjs'
import { recordClient, clearClientLogs } from './services/clientLog.mjs'
import { requestJSON } from './services/apiClient.mjs'
import React, { useEffect, useState, useRef, useMemo } from 'react'
import { HistoryEntry, NoteEditor } from './features/calendar/History.jsx'
import { planningDates, startRecord } from './lib/planningDates.mjs'
import {
  Sun,
  CalendarDays,
  Flag,
  UserRound,
  Bell,
  Settings,
  ChevronRight,
  ChevronLeft,
  ArrowUp,
  Mic,
  ChevronDown,
  Plus,
  X,
  Trophy,
  CalendarRange,
  RotateCcw,
  Check,
  Flower2,
  LoaderCircle,
  Trash2,
  Pencil,
  Pin,
  PinOff,
  Sparkles,
  CalendarPlus,
} from 'lucide-react'
import {
  shift,
  fmt,
  id,
  pad,
  goal,
  inferWindow,
  parseEvent,
  progress,
  supportMode,
  localPlan,
  flexibleDay,
  windowFor,
  recommendation,
} from './lib/planner.mjs'
import './styles/style.css'
import Profile from './features/profile/Profile.jsx'
import When from './features/calendar/When.jsx'
import './styles/planning.css'
import Workout from './features/goals/Workout.jsx'
import { HelpMenu, HelpGuide } from './features/support/Help.jsx'
import { exercises } from './features/support/exercises.mjs'
import Reminder, { syncReminders } from './features/goals/Reminder.jsx'
import { Meter, Checklist, TaskEditor } from './features/goals/Goals.jsx'
import { displayGoal, score, workoutIntent, slots } from './lib/routine.mjs'
import Week from './features/calendar/Week.jsx'
import Progress, { Achievement } from './features/progress/Progress.jsx'
import {
  rewards,
  preserveWorkoutWeeks,
  newAchievements,
} from './lib/rewards.mjs'
import {
  Shortcuts,
  Prepare,
  Level,
  DayTasks,
} from './features/today/DayBook.jsx'
import { deleteTask, editTask, taskDraft, learningFrom } from './lib/tasks.mjs'
import { tasksOn, stepDay, entries } from './lib/schedule.mjs'
import { requestPlan, aiMessage, replaceable } from './services/ai.mjs'
import Replan from './features/goals/Replan.jsx'
import './styles/theme.css'
import Calendar from './features/calendar/Calendar.jsx'
import Sheet from './components/Sheet.jsx'

import { storage, startData } from './services/storage.mjs'
import {
  today,
  timeLabel,
  labelWindow,
  contains,
  firstDay,
} from './lib/dates.mjs'

const pages = [
  ['Today', Sun],
  ['Week', CalendarRange],
  ['Progress', Trophy],
  ['Calendar', CalendarDays],
  ['Me', UserRound],
]
export default function App() {
  const [db, save] = useState(startData),
    [showAllStarts, setShowAllStarts] = useState(false),
    [preset, setPreset] = useState(null),
    [workout, setWorkout] = useState(null),
    [guide, setGuide] = useState(''),
    [now, clock] = useState(today),
    [setup, configure] = useState(!db.profile),
    [periodDraft, planFor] = useState(null),
    [jumpDay, jumping] = useState(now),
    [day, setDay] = useState(now),
    [page, setPage] = useState(0),
    [modal, show] = useState(''),
    [input, type] = useState(''),
    [note, tell] = useState(''),
    [busy, wait] = useState(false),
    [available, api] = useState(false),
    [draft, edit] = useState({}),
    [gid, pick] = useState(),
    [listening, listen] = useState(false),
    [failed, fail] = useState(false)
  const capture = useRef(),
    speech = useRef(),
    toast = useRef(),
    dbRef = useRef(db)
  const patch = (obj) => save((old) => ({ ...old, ...obj }))
  const records = db.records || []
  const datesForInput = planningDates(day, periodDraft, now)
  const openRecord = (record) => {
    edit(record)
    show('record')
  }
  const dayRecords = records
    .filter((record) => contains(record, day))
    .map((record) => (
      <HistoryEntry key={record.id} record={record} open={openRecord} />
    ))
  function logEntry(text, period) {
    const record = { ...period, id: id(), text }
    save((old) => ({ ...old, records: [record, ...(old.records || [])] }))
    type('')
    planFor(null)
    viewDay(period.day)
    notify('Logged · ' + labelWindow(period))
  }
  function withStartRecord(old, created) {
    const record = startRecord(created, now)
    return record ? { records: [record, ...(old.records || [])] } : {}
  }
  function selectDay(value) {
    planFor(null)
    setDay(value)
  }
  const gap = day === now && shift(db.last, 7) <= now
  const goals = db.goals.map((a) => displayGoal(a, day))
  const active = goals.filter((a) =>
    a.week ? !a.week.end || a.week.end >= now : a.done.includes(false),
  )
  const onPage = goals.filter((a) => tasksOn(a, day).length)
  const focus =
    onPage.find((a) => tasksOn(a, day).some((i) => !a.done[i])) || onPage[0]
  // Keep a weekly edit anchored to its original occurrence across midnight.
  const g =
    (modal === 'edit' || modal === 'deleteTask') && draft.occurrence
      ? displayGoal(
          db.goals.find((a) => a.id === gid),
          draft.occurrence,
        )
      : goals.find((a) => a.id === gid) || focus
  const weekly = goals.filter((a) => a.week)
  const stats = useMemo(() => rewards(db.goals), [db.goals])
  const previousStats = useRef(stats)
  const [achievement, celebrate] = useState(null)
  useEffect(() => {
    const before = previousStats.current
    previousStats.current = stats
    const earned = newAchievements(before, stats)
    if (earned && stats.steps > before.steps) celebrate(earned)
    else if (stats.xp < before.xp) celebrate(null)
  }, [stats])
  useEffect(() => {
    if (!achievement) return
    const timer = setTimeout(() => celebrate(null), 3400)
    return () => clearTimeout(timer)
  }, [achievement])
  const popup = achievement && <Achievement reward={achievement} />
  const viewDay = (k) => {
    setDay(k)
    setPage(0)
    window.scrollTo(0, 0)
  }
  const viewWeek = () => {
    setPage(1)
    window.scrollTo(0, 0)
  }
  const startPreset = (p) => {
    tell('')
    if (datesForInput.record) {
      type(p.title)
      capture.current?.focus()
      return
    }
    if (p.category === 'Health')
      setWorkout({
        text: p.title,
        start: datesForInput.day,
        end: datesForInput.window?.end,
        startedOn: datesForInput.startedOn,
        fromPreset: true,
      })
    else setPreset(p)
    window.scrollTo(0, 0)
  }
  const jump = (d) => {
    jumping(d)
    show('jump')
  }
  const events = db.events
    .slice()
    .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))
  const schedule = events.filter((e) => e.day === day)
  const agendaItems =
    page === 3
      ? entries(day, db.goals, schedule).filter(
          ({ event, goal, time }) => event || goal.week || time,
        )
      : []
  const sample = goals.some((a) => a.demo) || events.some((e) => e.demo)
  const period = windowFor(new Date().getHours())
  const predicted = recommendation(db.learning, period)
  const smallFirst = db.preference ? db.preference === 'small' : predicted.small

  const close = () => show('')
  const notify = (s) => {
    clearTimeout(toast.current)
    tell(s)
    toast.current = setTimeout(() => tell(''), 2400)
  }
  const update = (a, obj) =>
    save((old) => ({
      ...old,
      goals: old.goals.map((x) => (x.id === a.id ? { ...x, ...obj } : x)),
    }))
  const onUsage = (tokens) =>
    save((old) => ({ ...old, tokens: (old.tokens || 0) + tokens }))
  const navigate = (i) => {
    tell('')
    setPreset(null)
    setGuide('')
    setWorkout(null)
    setPage(i)
    if (i !== 1 && i !== 3) selectDay(today())
    close()
    window.scrollTo(0, 0)
  }
  const openGoal = (a, which = 'detail') => {
    pick(a?.id)
    if (Object.hasOwn(exercises, which)) {
      tell('')
      close()
      setGuide(which)
      window.scrollTo(0, 0)
      return
    }
    show(which)
  }
  useEffect(() => {
    dbRef.current = db
    try {
      localStorage.setItem(storage, JSON.stringify(db))
      fail(false)
    } catch {
      fail(true)
      recordClient({ event: 'storage', code: 'storage-error' })
    }
  }, [db])
  useEffect(() => {
    if (db.ai !== true) {
      api(false)
      return
    }
    let revision = 0
    const refresh = async () => {
      const request = ++revision
      try {
        const config = await requestJSON(
          'config',
          '/api/config',
          { signal: AbortSignal.timeout(90000) },
          (data) => typeof data?.available === 'boolean',
        )
        if (request === revision) api(config.available)
      } catch {
        if (request === revision) api(false)
      }
    }
    const offline = () => {
      revision++
      api(false)
    }
    void refresh()
    window.addEventListener('online', refresh)
    window.addEventListener('offline', offline)
    return () => {
      revision++
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', offline)
    }
  }, [db.ai])
  useEffect(() => {
    const check = () => {
      let current = today()
      if (current !== now) {
        clock(current)
        setDay((d) => (d === now ? current : d))
      }
      const moment =
        pad(new Date().getHours()) + ':' + pad(new Date().getMinutes())
      const due = dbRef.current.events.filter(
        (e) => !e.demo && e.time === moment && e.day === current && !e.shown,
      )
      if (due.length) {
        notify(due.map((a) => a.title).join(', '))
        save((old) => ({
          ...old,
          events: old.events.map((e) =>
            due.includes(e) ? { ...e, shown: true } : e,
          ),
        }))
      }
    }
    const id = setInterval(check, 10000)
    return () => clearInterval(id)
  }, [now])
  useEffect(() => {
    if (shift(db.last, 7) > now && db.last !== now) patch({ last: now })
  }, [now, db.last, gap])
  useEffect(() => {
    void syncReminders(db.goals)
  }, [db.goals, now])
  useEffect(() => {
    const listen = (e) => {
      if (e.data === 'workout-today') navigate(0)
    }
    navigator.serviceWorker?.addEventListener('message', listen)
    return () => navigator.serviceWorker?.removeEventListener('message', listen)
  }, [])
  function openTask(a, i) {
    pick(a.id)
    edit({ ...taskDraft(a, i), returnTo: modal })
    show('edit')
  }
  function toggle(a, i, checkedDay = day) {
    const completed = !a.done[i]
    const done = [...a.done]
    done[i] = completed
    const history = { ...a.history }
    if (a.week) {
      if (completed) history[a.dates[i]] = true
      else delete history[a.dates[i]]
    }
    const small = !!a.adjustments?.[a.dates?.[i] || i] || a.steps[i][1] <= 3
    const field = small ? 'small' : 'regular'
    const tag = a.id + '-' + (a.dates?.[i] || i)
    const previous = db.recent || []
    const recent = previous.filter((x) => x.tag !== tag)
    if (completed && !a.demo) recent.push({ tag, period, small })
    const learning = learningFrom(recent)
    const { count, total } = score({ ...a, done })
    save((old) => ({
      ...old,
      last: now,
      stats: {
        ...old.stats,
        [field]: Math.max(0, old.stats[field] + (completed ? 1 : -1)),
      },
      learning,
      recent: recent.slice(-24),
      goals: old.goals.map((x) =>
        x.id === a.id
          ? {
              ...x,
              ...(a.week
                ? { history }
                : {
                    done,
                    at: count,
                    finishedOn: count === total ? checkedDay : null,
                  }),
            }
          : x,
      ),
    }))
    if (completed) {
      const after = rewards(
        db.goals.map((x) =>
          x.id === a.id ? { ...x, ...(a.week ? { history } : { done }) } : x,
        ),
      )
      const gain = after.xp - stats.xp
      const message =
        count === total
          ? a.week
            ? 'Weekly target reached!'
            : 'Goal complete!'
          : count + ' of ' + total + ' complete'
      notify(
        <span className="reward-note" key={after.xp}>
          <Trophy />
          <span>
            {gain > 0 ? '+' + gain + ' XP · ' : ''}
            {message}
          </span>
        </span>,
      )
    } else notify('Check removed')
  }
  function applyGuide({ id, index, action, minutes, cue }) {
    const target = goals.find((a) => a.id === id)
    const restart = guide === 'restart'
    const dateKey = target.dates?.[index] || index
    const updated = {
      ...db.goals.find((a) => a.id === id),
      adjustments: {
        ...target.adjustments,
        [dateKey]: { action, minutes, cue },
      },
    }
    if (restart && !target.week && stepDay(target, index) < now) {
      updated.scheduled = { ...target.scheduled, [index]: now }
    }
    patch({
      last: now,
      stats: { ...db.stats, restarts: db.stats.restarts + Number(restart) },
      goals: [updated, ...db.goals.filter((a) => a.id !== id)],
    })
    setGuide('')
    setPage(0)
    setDay(updated.week ? target.dates[index] : stepDay(updated, index))
    window.scrollTo(0, 0)
    notify('Plan updated')
  }
  function saveWorkout(week, steps, ai) {
    const old = workout.existing
    const a = goal(old?.title || 'My weekly workouts', steps, week.start)
    Object.assign(a, {
      week,
      history: old?.history || {},
      pastWeeks: preserveWorkoutWeeks(old, week, now),
      id: old?.id || a.id,
      reminder: old?.reminder || false,
      ai,
      startedOn: old?.startedOn || workout.startedOn,
    })
    if (old?.taskOptions) a.taskOptions = old.taskOptions
    if (old?.adjustments) a.adjustments = old.adjustments
    if (week.end) a.window = { kind: 'range', day: week.start, end: week.end }
    save((prev) => ({
      ...prev,
      last: now,
      ...(!old && withStartRecord(prev, a)),
      goals: [a, ...prev.goals.filter((x) => x.id !== a.id)],
    }))
    navigate(0)
    setDay(firstDay({ day: week.start, end: week.end || '9999-12-31' }, now))
    planFor(null)
    if (!workout.fromPreset && !old) type('')
    notify('Plan saved · See your sessions in Week')
  }
  function reminders(a) {
    return (
      <Reminder
        key={a.id}
        goal={db.goals.find((raw) => raw.id === a.id)}
        onChange={(reminder) => update(a, { reminder })}
      />
    )
  }
  function eventForm(e = {}) {
    edit({ title: '', day, time: '', ...e })
    show('event')
  }
  function saveEvent(e) {
    e.preventDefault()
    if (!draft.title.trim()) return
    const item = {
      ...draft,
      title: draft.title.trim(),
      id: draft.id || id(),
      shown: false,
      demo: false,
    }
    patch({ events: [...events.filter((e) => e.id !== item.id), item] })
    setDay(item.day)
    setPage(0)
    close()
    notify('Saved to calendar')
  }
  function match(text) {
    const words =
      text
        .toLowerCase()
        .match(/[a-z]{3,}/g)
        ?.filter(
          (w) =>
            ![
              'the',
              'and',
              'for',
              'with',
              'was',
              'did',
              'have',
              'just',
              'this',
              'that',
              'from',
              'been',
              'finished',
            ].includes(w),
        ) || []
    return active.find((a) =>
      words.some((w) =>
        (a.title + ' ' + a.steps.map((s) => s[0]).join(' '))
          .toLowerCase()
          .includes(w.slice(0, Math.max(4, w.length - 2))),
      ),
    )
  }
  async function submit(e) {
    e.preventDefault()
    const s = input.trim()
    if (!s || busy) {
      capture.current?.focus()
      return
    }
    type('')
    // A selected historical day wins over dates, events and intentions in the note.
    if (datesForInput.record) return logEntry(s, datesForInput.record)
    const intent = supportMode(s)
    const selected = periodDraft || inferWindow(s, day)
    const when = selected ? firstDay(selected, now) : flexibleDay(s, day)
    const dates = planningDates(when, selected, now)
    if (dates.record) return logEntry(s, dates.record)
    if (
      workoutIntent(s) &&
      !progress(s) &&
      (!intent || intent === 'restart') &&
      !/(haven.t|missed|fell off|stopped|last week|been weeks)/i.test(s)
    ) {
      setWorkout({
        text: s,
        start: dates.day,
        end: dates.window?.end,
        startedOn: dates.startedOn,
      })
      window.scrollTo(0, 0)
      return
    }
    if (intent === 'restart') {
      openGoal(match(s) || focus || active[0], 'restart')
      return
    }
    if (intent) {
      openGoal(focus || active[0], intent)
      return
    }
    const appointment = parseEvent(
      s,
      selected?.day || day,
      selected?.kind === 'day',
    )
    if (appointment) {
      if (selected && selected.kind !== 'day') {
        type(s)
        show('eventDate')
        return
      }
      planFor(null)
      eventForm(selected ? { ...appointment, day: selected.day } : appointment)
      return
    }
    if (!selected && day === now && progress(s) && active.length) {
      openGoal(match(s) || focus || active[0], 'progress')
      return
    }
    await addPlan(s, when, selected, db.ai)
  }
  async function addPlan(s, when, selected, useAI) {
    const dates = planningDates(when, selected, today())
    if (dates.record) return logEntry(s, dates.record)
    when = dates.day
    selected = dates.window
    type('')
    planFor(null)
    const local = localPlan(s)
    let plan = local,
      fallback
    if (
      useAI &&
      !local.repeat &&
      local.steps.length > 1 &&
      !/\bthen\b|→|->|;|\n/i.test(s)
    ) {
      if (available) {
        wait(true)
        try {
          plan = await requestPlan(s, smallFirst)
        } catch (error) {
          fallback = error.message
        } finally {
          wait(false)
        }
      } else fallback = 'unavailable'
    }
    const used = plan.tokens || 0
    const created = goal(plan.title, plan.steps, when)
    created.startedOn = dates.startedOn
    if (local.repeat) {
      created.week = repeatingWeek(when, local.repeat.count, selected?.end)
      created.history = {}
      created.day = created.week.start
      created.repeat = local.repeat
    }
    if (selected) created.window = selected
    else if (created.week) created.window = undefined
    else if (when !== now)
      created.window = { day: when, end: when, kind: 'day' }
    created.done = created.steps.map(() => false)
    created.ai = !!used
    if (fallback) created.aiError = fallback
    if (
      !used &&
      (local.generic || local.language) &&
      db.ai !== false &&
      useAI !== false
    )
      created.offerAI = true
    if (
      !used &&
      !local.repeat &&
      !local.language &&
      !local.generic &&
      smallFirst &&
      created.steps.length > 1 &&
      created.steps[0][2] &&
      !/just one minute/i.test(created.steps[0][2])
    ) {
      created.steps.unshift([created.steps[0][2], 2])
      created.done.unshift(false)
    }
    if (
      !created.week &&
      !created.window &&
      created.steps.length > 1 &&
      !/\b(today|tonight|then)\b|→|->|;/i.test(s)
    ) {
      created.window = {
        kind: 'range',
        day: when,
        end: shift(when, created.steps.length - 1),
      }
    }
    save((old) => ({
      ...old,
      last: now,
      tokens: (old.tokens || 0) + used,
      ...withStartRecord(old, created),
      goals: [created, ...old.goals],
    }))
    setPage(0)
    setDay(created.day)
    notify(
      (fallback ? 'Local plan saved' : used ? 'AI plan saved' : 'Plan added') +
        (created.window ? ' · ' + labelWindow(created.window) : ''),
    )
  }
  function voice() {
    if (listening) {
      speech.current?.stop()
      return
    }
    const ASR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!ASR) {
      notify('Use the microphone on your keyboard for dictation.')
      return
    }
    const r = (speech.current = new ASR())
    r.lang = 'en-US'
    r.onresult = (e) =>
      type((v) => (v + ' ' + e.results[0][0].transcript).trim())
    r.onerror = () =>
      notify('Couldn’t hear you. Check microphone access or type instead.')
    r.onend = () => listen(false)
    try {
      r.start()
      listen(true)
    } catch {
      listen(false)
    }
  }
  const captureBox = (
    <>
      <form className="capture panel row" onSubmit={submit}>
        <Sparkles className="magic" strokeWidth={1.55} />
        <input
          aria-label="What's on your mind?"
          ref={capture}
          value={input}
          disabled={busy}
          maxLength={800}
          placeholder={busy ? 'Planning…' : 'What’s on your mind?'}
          onChange={(e) => type(e.target.value)}
        />
        <button
          type="button"
          aria-label="Dictate"
          onClick={voice}
          className={listening ? 'listening' : ''}
        >
          <Mic />
        </button>
        <button className="submit" disabled={busy} aria-label="Add to planner">
          {busy ? <LoaderCircle /> : <ArrowUp />}
        </button>
      </form>
      <div className="plan-controls row">
        <button
          type="button"
          disabled={busy}
          className={periodDraft ? 'marked' : ''}
          aria-label="Plan ahead"
          onClick={() => show('plan')}
        >
          <CalendarDays />
          {periodDraft ? labelWindow(periodDraft) : 'Plan ahead'}
          <ChevronDown />
        </button>
        {periodDraft && (
          <button aria-label="Clear dates" onClick={() => planFor(null)}>
            <X />
          </button>
        )}
        {!periodDraft && day !== now && (
          <button onClick={() => jump(day)}>
            {fmt(day, { dateStyle: 'medium' })}
          </button>
        )}
      </div>
      {datesForInput.record ? (
        <p className="history-hint" role="status">
          Save as a completed note for {labelWindow(datesForInput.record)}.
        </p>
      ) : datesForInput.startedOn ? (
        <p className="history-hint" role="status">
          Started {fmt(datesForInput.startedOn)}. New tasks begin today.
        </p>
      ) : null}
    </>
  )
  const calendar = (
    <Calendar
      overview={page === 3}
      {...{
        day,
        setDay: selectDay,
        records,
        events,
        now,
        active: db.goals,
        jump,
        openGoal,
      }}
    />
  )
  const agenda = (
    <section className="agenda">
      <div className="between">
        <h2>
          {page === 3
            ? fmt(day, { weekday: 'short', month: 'long', day: 'numeric' })
            : day === now
              ? 'Today’s schedule'
              : 'Schedule'}
        </h2>
        {schedule.length > 0 && (
          <button
            className="add"
            aria-label="Add event"
            onClick={() => eventForm()}
          >
            <Plus />
          </button>
        )}
      </div>
      {agendaItems.map(({ event, goal, i, time, action, done }, index) => (
        <button
          key={event ? event.id : goal.id + ':' + i}
          className="event"
          onClick={() => (event ? eventForm(event) : openGoal(goal))}
        >
          <span>{timeLabel(time)}</span>
          <i className={'line c' + (event ? index % 3 : 2)} />
          <strong>{event ? event.title : action}</strong>
          {done ? <Check /> : <ChevronRight />}
        </button>
      ))}
      {!schedule.length && (
        <button
          className="option empty-schedule"
          aria-label="Add event"
          onClick={() => eventForm()}
        >
          <CalendarPlus /> Add an event
        </button>
      )}
    </section>
  )
  const help = (
    <HelpMenu
      preferred={db.pinnedHelp || db.profile?.help}
      open={(key) => openGoal(focus || active[0], key)}
    />
  )
  const goalList = (items, fn) => (
    <>
      {items.map((a) => (
        <button key={a.id} className="option goal-row" onClick={() => fn(a)}>
          <Flag />
          <span>
            {a.title}
            <Meter goal={a} />
            {a.window && <small>{labelWindow(a.window)}</small>}
          </span>
          <ChevronRight />
        </button>
      ))}
    </>
  )
  const reset = (
    <button className="option" onClick={() => show('samples')}>
      <Flower2 />
      Remove example plans and events
      <ChevronRight />
    </button>
  )
  const settings = (
    <>
      <h2>Planner settings</h2>
      <div className="option">
        <span>
          AI planning
          <small>
            When enabled, Yougently sends goal text, planning details and step
            size to OpenAI to suggest steps.
            {db.ai && !available && ' Using local steps until AI connects.'}
          </small>
        </span>
        <input
          aria-label="Enable AI"
          type="checkbox"
          disabled={busy}
          checked={!!db.ai}
          onChange={(e) => patch({ ai: e.target.checked })}
        />
      </div>
      <Diagnostics />
      <p>Plans and preferences stay on this device.</p>
      <a className="privacy-link" href="/privacy.html" target="_blank" rel="noopener noreferrer">
        Privacy policy
      </a>
      {sample && reset}
      <button className="option" onClick={() => show('erase')}>
        <Trash2 />
        Clear planner data
      </button>
    </>
  )
  const nav = (
    <nav aria-label="Planner">
      {pages.map(([name, Icon], i) => (
        <button
          key={i}
          onClick={() => navigate(i)}
          aria-current={page === i ? 'page' : undefined}
          className={page === i ? 'active' : ''}
        >
          <Icon />
          {name}
        </button>
      ))}
    </nav>
  )
  const dayNav = (
    <div className="dateNav row">
      <button
        className="jump"
        aria-label="Jump to date"
        onClick={() => jump(day)}
      >
        <CalendarDays />
        <span>Jump to date</span>
      </button>
      <button
        aria-label="Previous day"
        onClick={() => selectDay(shift(day, -1))}
      >
        <ChevronLeft />
      </button>
      <button onClick={() => selectDay(now)}>Today</button>
      <button aria-label="Next day" onClick={() => selectDay(shift(day, 1))}>
        <ChevronRight />
      </button>
    </div>
  )
  if (db.ai == null)
    return (
      <main className="ai-welcome">
        <div className="brand row">
          <img src="/brand.svg" alt="" />
          Yougently
        </div>
        <section>
          <div className="ai-mark">
            <Sparkles />
          </div>
          <h1>
            Use AI to plan
            <br />
            your goals?
          </h1>
          <p>
            Turn a goal into steps that fit your week. You can edit each one.
          </p>
          <div className="ios-group">
            <strong>What gets shared</strong>
            <p>
              Yougently sends your goal text, planning details and preferred
              step size to OpenAI for suggestions. Past notes and help
              reflections stay on this device.
            </p>
          </div>
        </section>
        <footer>
          <button className="primary" onClick={() => patch({ ai: true })}>
            Enable AI planning
          </button>
          <button onClick={() => patch({ ai: false })}>
            Continue without AI
          </button>
          <small>Free during beta. Change this anytime in Me.</small>
          <a className="privacy-link" href="/privacy.html" target="_blank" rel="noopener noreferrer">
            Privacy policy
          </a>
        </footer>
      </main>
    )
  if (setup)
    return (
      <Profile
        initial={db.profile}
        preference={db.preference}
        back={() => configure(false)}
        finish={(profile, preference) => {
          setShowAllStarts(false)
          patch({ profile, preference })
          configure(false)
          navigate(0)
        }}
      />
    )
  return (
    <>
      <header>
        <div className="wrap between">
          <button className="brand" onClick={() => navigate(0)}>
            <img src="/brand.svg" alt="" />
            Yougently
          </button>
          {nav}
          <div className="tools row">
            <button
              aria-label="Reminders"
              className="bell"
              onClick={() => show('bell')}
            >
              <Bell />
              {events.some((e) => e.day === now) && <i />}
            </button>
            <button aria-label="Settings" onClick={() => show('settings')}>
              <Settings />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {preset ? (
          <Prepare
            preset={preset}
            {...{ available: available && !!db.ai, ai: !!db.ai, onUsage }}
            day={periodDraft ? firstDay(periodDraft, now) : day}
            window={periodDraft}
            small={smallFirst}
            onCancel={() => setPreset(null)}
            onSave={(a) => {
              save((prev) => ({
                ...prev,
                last: now,
                ...withStartRecord(prev, a),
                goals: [a, ...prev.goals],
              }))
              navigate(0)
              setDay(a.day)
              planFor(null)
              notify('Plan saved')
            }}
          />
        ) : workout ? (
          <Workout
            request={workout}
            events={events}
            small={smallFirst}
            useAI={available && db.ai}
            onUsage={(tokens) =>
              save((old) => ({ ...old, tokens: (old.tokens || 0) + tokens }))
            }
            onCancel={() => {
              if (!workout.existing && !workout.fromPreset) type(workout.text)
              setWorkout(null)
            }}
            onSave={saveWorkout}
          />
        ) : guide ? (
          <HelpGuide
            key={guide}
            pinned={guide === db.pinnedHelp}
            pin={(pinnedHelp) => {
              patch({ pinnedHelp })
              navigate(0)
              notify(pinnedHelp ? 'Pinned to Today' : 'Guide unpinned')
            }}
            otherPin={exercises[db.pinnedHelp]?.label}
            goals={active.map((a) => ({
              ...a,
              done: a.done.map((v, i) => v || !slots(a).includes(i)),
            }))}
            initialId={gid}
            mode={guide}
            onClose={() => setGuide('')}
            onApply={applyGuide}
          />
        ) : (
          <>
            {page !== 1 && page !== 2 && (
              <div className="heading between">
                <h1>
                  {page ? (
                    pages[page][0]
                  ) : (
                    <>
                      {day === now ? 'Today' : fmt(day, { weekday: 'long' })}
                      <small>
                        {fmt(day, {
                          weekday: day === now ? 'long' : undefined,
                          day: 'numeric',
                          month: 'long',
                        })}
                      </small>
                    </>
                  )}
                </h1>
                {(page === 0 || page === 3) && dayNav}
              </div>
            )}
            {failed && (
              <p role="alert">
                Storage unavailable. Changes won’t survive a reload.
              </p>
            )}
            {page === 0 && (
              <div className="layout daily">
                <div className="day-content">
                  {captureBox}
                  {exercises[db.pinnedHelp] && (
                    <div className="pinned-help">
                      <button
                        onClick={() =>
                          openGoal(focus || active[0], db.pinnedHelp)
                        }
                      >
                        <Pin />
                        <span>
                          <small>Pinned guide</small>
                          {exercises[db.pinnedHelp].label}
                        </span>
                        <ChevronRight />
                      </button>
                      <button
                        aria-label="Unpin guide"
                        onClick={() => {
                          patch({ pinnedHelp: '' })
                          notify('Guide unpinned')
                        }}
                      >
                        <PinOff />
                      </button>
                    </div>
                  )}
                  <Shortcuts
                    priorities={db.profile?.areas}
                    expanded={showAllStarts}
                    onExpand={setShowAllStarts}
                    start={startPreset}
                    disabled={busy}
                  />
                  {gap && active.length > 0 && (
                    <div className="recovery">
                      Pick up where you left off
                      <button
                        className="primary"
                        onClick={() => openGoal(focus || active[0], 'restart')}
                      >
                        Restart
                      </button>
                    </div>
                  )}
                  <DayTasks
                    {...{
                      goals,
                      dayRecords,
                      day,
                      now,
                      toggle,
                      openGoal,
                      viewWeek,
                      eventForm,
                      timeLabel,
                    }}
                    onEdit={openTask}
                    openAI={(a) => openGoal(a, 'replan')}
                    events={schedule}
                  />
                </div>
                <aside>
                  <Level stats={stats} open={() => navigate(2)} />
                  {calendar}
                  {help}
                </aside>
              </div>
            )}
            {page === 1 && (
              <Week
                {...{
                  day,
                  setDay: selectDay,
                  records,
                  openRecord,
                  now,
                  events,
                  openGoal,
                  toggle,
                  eventForm,
                  viewDay,
                }}
                goals={db.goals}
              />
            )}
            {page === 2 && (
              <Progress {...{ now, openGoal, stats }} goals={db.goals} />
            )}
            {page === 3 && (
              <div className="layout calendarView">
                <div>{calendar}</div>
                <aside>
                  {dayRecords}
                  {day < now && (
                    <button
                      className="option"
                      onClick={() =>
                        openRecord({ day, end: day, kind: 'day', text: '' })
                      }
                    >
                      <Plus /> Add past note
                    </button>
                  )}
                  {agenda}
                  {goalList(
                    goals.filter((a) => tasksOn(a, day).length),
                    (a) => openGoal(a),
                  )}
                </aside>
              </div>
            )}
            {page === 4 && (
              <section className="narrow profile">
                <div className="ios-group">
                  <button
                    className="option"
                    onClick={() => {
                      configure(true)
                      window.scrollTo(0, 0)
                    }}
                  >
                    <Pencil />
                    <span>
                      Edit profile<small>{db.profile.areas.join(' · ')}</small>
                    </span>
                    <ChevronRight />
                  </button>
                </div>
                {weekly.filter((a) => !a.week.routine).map(reminders)}
                <div className="ios-group">
                  <h2>What I’ve learned</h2>
                  <p>
                    {predicted.why ||
                      (db.stats.regular + db.stats.small === 0
                        ? 'No step history yet.'
                        : 'No clear pattern yet.')}
                  </p>
                  {db.stats.small + db.stats.regular + db.stats.restarts >
                    0 && (
                    <p>
                      {db.stats.small} small starts · {db.stats.regular} full
                      steps · {db.stats.restarts} restarts
                    </p>
                  )}
                  <label>
                    Step size for new goals
                    <select
                      aria-describedby="step-size-help"
                      value={db.preference || ''}
                      onChange={(e) => patch({ preference: e.target.value })}
                    >
                      <option value="">Adaptive</option>
                      <option value="small">Small start</option>
                      <option value="full">Full step</option>
                    </select>
                  </label>
                  <p id="step-size-help" aria-live="polite">
                    {db.preference === 'small'
                      ? 'New goals start with a shorter first step when possible.'
                      : db.preference === 'full'
                        ? 'New goals start with the full first step, whatever the time of day.'
                        : 'Adaptive mode compares small and full steps by time of day using up to 24 recent check-offs. Examples don’t train it.'}
                  </p>
                  <button className="option" onClick={() => show('memory')}>
                    <RotateCcw />
                    Reset behavioral memory
                  </button>
                </div>
                <div className="ios-group">{settings}</div>
              </section>
            )}
            {sample && page !== 4 && (
              <button className="foot" onClick={() => show('samples')}>
                Example plans included · Remove
              </button>
            )}
          </>
        )}
      </main>
      {!modal && popup}
      {note && !modal && !achievement && (
        <div className="toast" role="status">
          {note}
        </div>
      )}
      {modal && (
        <Sheet close={close} key={modal}>
          {popup}
          {modal === 'record' && (
            <NoteEditor
              record={draft}
              onSave={(updated) => {
                patch({
                  records: updated.id
                    ? records.map((item) =>
                        item.id === updated.id ? updated : item,
                      )
                    : [{ ...updated, id: id() }, ...records],
                })
                close()
                notify('Note saved')
              }}
              remove={() => show('removeRecord')}
            />
          )}
          {modal === 'removeRecord' && (
            <>
              <h2>Remove this note?</h2>
              <p>{labelWindow(draft)} · Your tasks will stay unchanged.</p>
              <button
                className="primary"
                onClick={() => {
                  patch({
                    records: records.filter((item) => item.id !== draft.id),
                  })
                  close()
                }}
              >
                Remove note
              </button>
              <button onClick={() => show('record')}>Cancel</button>
            </>
          )}
          {modal === 'replan' && g && (
            <Replan
              key={g.id}
              goal={g}
              available={available && !!db.ai}
              small={smallFirst}
              onUsage={onUsage}
              cancel={close}
              apply={(steps) => {
                update(g, {
                  steps,
                  ai: true,
                  aiError: undefined,
                  offerAI: false,
                })
                show('detail')
                notify('Sessions updated')
              }}
            />
          )}
          {modal === 'jump' && (
            <When
              mode="jump"
              day={jumpDay}
              onCancel={close}
              onSave={(v) => {
                selectDay(v.day)
                close()
              }}
            />
          )}
          {modal === 'plan' && (
            <When
              day={day}
              value={periodDraft}
              onCancel={close}
              onSave={(v) => {
                planFor(v)
                close()
                setTimeout(() => capture.current?.focus(), 50)
              }}
            />
          )}
          {modal === 'eventDate' && (
            <>
              <h2>Which day is the event?</h2>
              <p>
                Timed appointments need a specific date. Your text is saved in
                the input.
              </p>
              <button className="primary" onClick={() => show('plan')}>
                Choose dates
              </button>
            </>
          )}
          {modal === 'archiveGoal' && g && (
            <>
              <h2>Mark this plan complete?</h2>
              <p>
                All steps will be marked done for {labelWindow(draft)}. Your
                original plan and its steps will stay in Progress.
              </p>
              <button
                className="primary"
                onClick={() => {
                  update(g, {
                    day: draft.day,
                    window: draft,
                    done: g.steps.map(() => true),
                    scheduled: undefined,
                    startedOn: undefined,
                  })
                  selectDay(draft.day)
                  notify('Plan marked complete')
                  close()
                }}
              >
                Mark complete and log
              </button>
              <button onClick={() => show('reschedule')}>Cancel</button>
            </>
          )}
          {modal === 'reschedule' && g && (
            <When
              day={g.day}
              value={g.window}
              onCancel={close}
              onSave={(v) => {
                const when = firstDay(v, now)
                const dates = planningDates(when, v, now)
                if (dates.record) {
                  edit(dates.record)
                  show('archiveGoal')
                  return
                }
                update(g, {
                  window: dates.window,
                  day: dates.day,
                  startedOn: dates.startedOn || g.startedOn,
                  scheduled: undefined,
                  skips: 0,
                })
                if (
                  dates.startedOn &&
                  !g.startedOn &&
                  !records.some((item) => item.id === g.id)
                ) {
                  patch(
                    withStartRecord(db, { ...g, startedOn: dates.startedOn }),
                  )
                }
                selectDay(dates.day)
                close()
                notify('Plan updated · ' + labelWindow(dates.window))
              }}
            />
          )}
          {modal === 'remind' && g?.week && (
            <>
              <h2>{g.title}</h2>
              {reminders(g)}
            </>
          )}
          {modal === 'settings' && settings}
          {modal === 'bell' && (
            <>
              <h2>Reminders</h2>
              {weekly.filter((a) => !a.week.routine).map(reminders)}
              <p>
                Timed events appear here and alert you while the planner is
                open.
              </p>
              {events
                .filter((e) => e.day >= now)
                .map((a) => (
                  <button
                    key={a.id}
                    className="option"
                    onClick={() => eventForm(a)}
                  >
                    {a.title}
                    <small>
                      {fmt(a.day)} · {timeLabel(a.time)}
                    </small>
                  </button>
                ))}
              <button className="primary" onClick={() => eventForm()}>
                <Plus />
                Add event
              </button>
            </>
          )}
          {modal === 'event' && (
            <form onSubmit={saveEvent}>
              <h2>{draft.id ? 'Edit event' : 'Confirm event'}</h2>
              <label>
                Event
                <input
                  required
                  value={draft.title}
                  maxLength={120}
                  onChange={(e) => edit({ ...draft, title: e.target.value })}
                />
              </label>
              <label>
                Date
                <input
                  type="date"
                  required
                  value={draft.day}
                  onChange={(e) => edit({ ...draft, day: e.target.value })}
                />
              </label>
              <label>
                Time · optional
                <input
                  type="time"
                  value={draft.time}
                  onChange={(e) => edit({ ...draft, time: e.target.value })}
                />
              </label>
              <button className="primary">Save event</button>
              {draft.id && (
                <button type="button" onClick={() => show('deleteEvent')}>
                  Delete
                </button>
              )}
            </form>
          )}
          {modal === 'deleteEvent' && (
            <>
              <h2>Delete this event?</h2>
              <p>
                {draft.title} · {fmt(draft.day)}
              </p>
              <button
                className="primary"
                onClick={() => {
                  patch({ events: events.filter((e) => e.id !== draft.id) })
                  close()
                }}
              >
                Delete event
              </button>
            </>
          )}
          {(modal === 'detail' || modal === 'progress') && g && (
            <>
              <h2>
                {modal === 'progress' ? 'What did you finish?' : g.title}
                <button
                  aria-label="Rename goal"
                  onClick={() => {
                    edit({ title: g.title })
                    show('rename')
                  }}
                >
                  <Pencil />
                </button>
              </h2>
              <Meter goal={g} />
              {note && !achievement && (
                <div className="toast" role="status">
                  {note}
                </div>
              )}
              <Checklist
                goal={g}
                onToggle={toggle}
                onEdit={g.archived ? undefined : openTask}
              />
              {replaceable(g).length > 0 && (
                <button className="option" onClick={() => show('replan')}>
                  <Sparkles />
                  <span>
                    Plan with AI
                    {g.aiError && <small>{aiMessage(g.aiError)}</small>}
                  </span>
                  <ChevronRight />
                </button>
              )}
              {g.week ? (
                <>
                  {!g.week.routine && (
                    <button
                      className="option"
                      onClick={() => {
                        close()
                        setWorkout({
                          text: g.title,
                          start: g.week.start,
                          end: g.week.end,
                          existing: db.goals.find((raw) => raw.id === g.id),
                        })
                        window.scrollTo(0, 0)
                      }}
                    >
                      <CalendarDays />
                      Edit weekly routine
                    </button>
                  )}
                  {g.week.routine ? (
                    <p>
                      {g.repeat?.count} sessions per week · {g.repeat?.minutes}{' '}
                      minutes each
                    </p>
                  ) : (
                    reminders(g)
                  )}
                </>
              ) : (
                <button
                  className="option"
                  aria-label="Change dates"
                  onClick={() => show('reschedule')}
                >
                  <CalendarDays />
                  {labelWindow(g.window) || 'Change dates'}
                  <ChevronDown />
                </button>
              )}
              {g.startedOn && (
                <p>Started {fmt(g.startedOn, { dateStyle: 'medium' })}</p>
              )}
              {slots(g).some((i) => !g.done[i]) && (
                <button className="option" onClick={() => openGoal(g, 'stuck')}>
                  <Sparkles />
                  I’m stuck
                </button>
              )}
              {modal === 'progress' &&
                goalList(
                  active.filter((a) => a.id !== g.id),
                  (a) => openGoal(a, 'progress'),
                )}
              <button className="option" onClick={() => show('delete')}>
                <Trash2 />
                Remove goal
              </button>
            </>
          )}
          {modal === 'rename' && g && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!draft.title.trim()) return
                update(g, { title: draft.title.trim() })
                show('detail')
              }}
            >
              <h2>Rename goal</h2>
              <label>
                Goal
                <input
                  required
                  maxLength={180}
                  value={draft.title}
                  onChange={(e) => edit({ ...draft, title: e.target.value })}
                />
              </label>
              <button className="primary">Save goal</button>
            </form>
          )}
          {modal === 'edit' && g && (
            <TaskEditor
              goal={g}
              draft={draft}
              edit={edit}
              onSave={() => {
                update(g, editTask(g, draft))
                show(draft.returnTo)
                if (!draft.returnTo) notify('Plan updated')
              }}
              onDelete={() => show('deleteTask')}
            />
          )}
          {modal === 'deleteTask' && g && (
            <>
              <h2>Delete this task?</h2>
              <p>
                {g.adjustments?.[g.dates?.[draft.index] || draft.index]
                  ?.action || g.steps[draft.index][0]}
              </p>
              <p>
                {g.week
                  ? 'Only this date will be removed.' +
                    ' ' +
                    fmt(g.dates[draft.index])
                  : g.steps.length === 1
                    ? 'This is the last task. Its goal will also be removed.'
                    : 'The other tasks will keep their dates.'}{' '}
                XP will be recalculated.
              </p>
              <button
                className="primary task-delete"
                onClick={() => {
                  const date = stepDay(g, draft.index)
                  save((old) => deleteTask(old, g.id, draft.index, date, now))
                  close()
                  notify('Task deleted')
                }}
              >
                Delete task
              </button>
              <button onClick={() => show('edit')}>Cancel</button>
            </>
          )}
          {modal === 'delete' && g && (
            <>
              <h2>Remove this goal?</h2>
              <p>{g.title} and its earned XP will be removed.</p>
              <button
                className="primary"
                onClick={() => {
                  patch({ goals: db.goals.filter((x) => x.id !== g.id) })
                  close()
                }}
              >
                Remove goal
              </button>
            </>
          )}
          {modal === 'samples' && (
            <>
              <h2>Remove examples?</h2>
              <p>Your own plans and events will stay.</p>
              <button
                className="primary"
                onClick={() => {
                  patch({
                    events: events.filter((e) => !e.demo),
                    goals: db.goals.filter((a) => !a.demo),
                  })

                  close()
                }}
              >
                Remove examples
              </button>
            </>
          )}
          {modal === 'memory' && (
            <>
              <h2>Reset memory?</h2>
              <p>Your plans, progress and events will stay.</p>
              <button
                className="primary"
                onClick={() => {
                  patch({
                    recent: [],
                    learning: {},
                    pinnedHelp: '',
                    stats: { small: 0, regular: 0, restarts: 0 },
                    goals: db.goals.map((a) => ({ ...a, skips: 0 })),
                  })
                  close()
                }}
              >
                Reset memory
              </button>
            </>
          )}
          {modal === 'erase' && (
            <>
              <h2>Clear all data?</h2>
              <p>
                Deletes your plans, events and preferences from this browser.
              </p>
              <button
                className="primary"
                disabled={busy}
                onClick={async () => {
                  if (!(await syncReminders([]))) {
                    notify('Unable to cancel reminders. Check your connection.')
                    close()
                    return
                  }
                  clearClientLogs()
                  save({
                    last: now,
                    stats: { small: 0, regular: 0, restarts: 0 },
                    goals: [],
                    events: [],
                  })
                  type('')
                  planFor(null)
                  configure(true)

                  navigate(0)
                }}
              >
                Clear all data
              </button>
            </>
          )}
        </Sheet>
      )}
    </>
  )
}
