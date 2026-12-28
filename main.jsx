import Diagnostics from './Diagnostics.jsx'
import { recordClient, clearClientLogs } from './clientLog.mjs'
import { requestJSON } from './apiClient.mjs'
import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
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
  Sparkles,
  CalendarPlus,
} from 'lucide-react'
import {
  date,
  key,
  shift,
  fmt,
  id,
  pad,
  goal,
  inferWindow,
  parseEvent,
  progress,
  support,
  returnIntent,
  localPlan,
  jobApplication,
  tiny,
  flexibleDay,
  windowFor,
  observe,
  recommendation,
} from './planner.mjs'
import './style.css'
import Profile from './Profile.jsx'
import When from './When.jsx'
import './planning.css'
import Workout from './Workout.jsx'
import Stuck from './Stuck.jsx'
import Reminder, { syncReminders } from './Reminder.jsx'
import { Meter, Checklist } from './Goals.jsx'
import { displayGoal, score, workoutIntent, occurs, slots } from './routine.mjs'
import Week from './Week.jsx'
import Progress from './Progress.jsx'
import { rewards, preserveWorkoutWeeks } from './rewards.mjs'
import { Shortcuts, Prepare, Level, DayTasks } from './DayBook.jsx'
import { tasksOn, stepDay } from './schedule.mjs'
import { requestPlan, aiMessage, upgradePractice, replaceable } from './ai.mjs'
import Replan from './Replan.jsx'
import './theme.css'
const storage = 'goodenough-v1',
  today = () => key(new Date())
const pages = [
  ['Today', Sun],
  ['Week', CalendarRange],
  ['Progress', Trophy],
  ['Calendar', CalendarDays],
  ['Me', UserRound],
]
const monthName = (k) => fmt(k, { month: 'long', year: 'numeric' })
const timeLabel = (t) =>
  t
    ? (+t.slice(0, 2) % 12 || 12) +
      t.slice(2) +
      (+t.slice(0, 2) >= 12 ? ' PM' : ' AM')
    : 'All day'
const blank = () => ({
  last: today(),
  stats: { regular: 0, small: 0, restarts: 0 },
  goals: [],
  events: [],
})
const startData = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(storage))
    if (!saved) return blank()
    // Retire the old sample data without changing a user's own plans.
    if (!saved.profile) {
      const templateTitles = ['Daily sketching', 'Read more']
      saved.goals = saved.goals.filter(
        (a) => !a.demo || a.at || !templateTitles.includes(a.title),
      )
      // Upgrade only untouched generic CV steps on unstarted job applications.
      const oldCV = JSON.stringify(localPlan('Update my CV').steps)
      for (const a of saved.goals) {
        if (
          !a.at &&
          !a.demo &&
          jobApplication.test(a.title) &&
          JSON.stringify(a.steps) === oldCV
        )
          a.steps = localPlan(a.title).steps
      }
      saved.events = saved.events.filter((e) => !e.demo)
    }
    saved.goals = saved.goals.map(upgradePractice)
    return saved
  } catch {
    return blank()
  }
}
const labelWindow = (w) => {
  if (!w) return ''
  if (w.kind === 'month') return monthName(w.day)
  if (w.kind === 'day') return fmt(w.day, { dateStyle: 'medium' })
  return (
    fmt(
      w.day,
      w.day.slice(0, 4) === w.end.slice(0, 4)
        ? undefined
        : { dateStyle: 'medium' },
    ) +
    ' – ' +
    fmt(w.end, { dateStyle: 'medium' })
  )
}
const contains = (w, k) => !!w && w.day <= k && k <= w.end
const plannedOn = (a, k) => tasksOn(displayGoal(a, k), k).length > 0
const firstDay = (w, k) => (contains(w, k) ? k : w.day)
function Doodle({ i }) {
  return (
    <svg
      viewBox="0 0 44 42"
      width="38"
      height="38"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
      aria-hidden
    >
      {
        [
          <path d="M2 32C10 38 6 11 22 16C46 24 11 39 13 16C15 -3 34 11 29 24C25 36 7 29 10 16Q13 7 28 12C45 18 23 32 18 23C9 8 34 6 32 22Q31 31 41 26M11 6L9 3m-4 8-3-1m31-2 4-4" />,
          <path d="M9 34C12 29 14 17 28 13M13 24Q12 12 37 5Q37 32 13 27M20 18L21 13M19 20L27 20M13 27Q4 26 4 16Q11 18 12 22M7 37q7-2 12-1" />,
          <path d="M17 32Q2 31 4 23Q5 16 11 17C11 5 28 4 29 15Q38 12 37 21C47 27 34 34 30 32M14 22q2 3 4 0m6 0q2 3 4 0M16 29l-3 8m10-8-3 9m10-9-3 7M35 4v6m-3-3h6" />,
        ][i]
      }
    </svg>
  )
}
function Calendar({
  overview,
  day,
  setDay,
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
              {events.some((e) => e.day === k) && <i />}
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
function Sheet({ children, close }) {
  const ref = useRef()
  useEffect(() => {
    let el = ref.current
    const heading = el.querySelector('h2')
    if (heading) {
      heading.id = 'sheet-title'
      el.setAttribute('aria-labelledby', heading.id)
    }
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => e.target === ref.current && close()}
    >
      <section className="sheet">
        <button aria-label="Close" className="close" onClick={close}>
          <X />
        </button>
        {children}
      </section>
    </dialog>
  )
}
function App() {
  const [db, save] = useState(startData),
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
  const gap = day === now && shift(db.last, 7) <= now
  const goals = db.goals.map((a) => displayGoal(a, day))
  const active = goals.filter((a) =>
    a.week ? !a.week.end || a.week.end >= now : a.done.includes(false),
  )
  const onPage = goals.filter((a) => tasksOn(a, day).length)
  const focus =
    onPage.find((a) => tasksOn(a, day).some((i) => !a.done[i])) || onPage[0]
  const g = goals.find((a) => a.id === gid) || focus
  const weekly = goals.filter((a) => a.week)
  const stats = rewards(db.goals)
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
    if (p.category === 'Health')
      setWorkout({
        text: p.title,
        start: periodDraft ? firstDay(periodDraft, now) : day,
        end: periodDraft?.end,
        fromPreset: true,
      })
    else setPreset(p)
    window.scrollTo(0, 0)
  }
  const preferredHelp = ['stuck', 'restart', 'break'].indexOf(db.profile?.help)
  const helpOrder = [0, 1, 2].sort(
    (a, b) => Number(b === preferredHelp) - Number(a === preferredHelp),
  )
  const jump = (d) => {
    jumping(d)
    show('jump')
  }
  const events = db.events
    .slice()
    .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))
  const schedule = events.filter((e) => e.day === day)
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
    if (i !== 1) setDay(today())
    close()
    window.scrollTo(0, 0)
  }
  const openGoal = (a, which = 'detail') => {
    pick(a?.id)
    if (['stuck', 'restart', 'break'].includes(which)) {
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
    requestJSON(
      'config',
      '/api/config',
      {},
      (data) => typeof data?.available === 'boolean',
    )
      .then((j) => api(!!j.available))
      .catch(() => {})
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
    const learning = recent
      .slice(-24)
      .reduce((data, x) => observe(data, x.period, x.small, true), {})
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
      const badge = after.badges.find(
        (b, i) => b.earned && !stats.badges[i].earned,
      )
      const message =
        after.level > stats.level
          ? 'Level ' + after.level + ' unlocked!'
          : count === total
            ? a.week
              ? 'Weekly target reached!'
              : 'Goal complete!'
            : badge
              ? badge.title + ' badge!'
              : count + ' of ' + total + ' complete'
      notify(
        <span className="reward-note" key={after.xp}>
          <Trophy />
          <span>
            {gain > 0 ? '+' + gain + ' XP · ' : ''}
            {message}
            {badge && (count === total || after.level > stats.level) && (
              <small>{badge.title} badge earned</small>
            )}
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
    })
    if (old?.adjustments) a.adjustments = old.adjustments
    if (week.end) a.window = { kind: 'range', day: week.start, end: week.end }
    save((prev) => ({
      ...prev,
      last: now,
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
    const selected = periodDraft || inferWindow(s, day)
    const when = selected ? firstDay(selected, now) : flexibleDay(s, day)
    if (
      workoutIntent(s) &&
      !progress(s) &&
      !support(s) &&
      !/(haven.t|missed|fell off|stopped|last week|been weeks)/i.test(s)
    ) {
      setWorkout({ text: s, start: when, end: selected?.end })
      window.scrollTo(0, 0)
      return
    }
    if (returnIntent(s)) {
      openGoal(match(s) || focus || active[0], 'restart')
      return
    }
    if (support(s)) {
      openGoal(
        focus || active[0],
        /scroll|picking|switch off|overthink|ruminat|unlucky|nothing good|spiral|break/i.test(
          s,
        )
          ? 'break'
          : 'stuck',
      )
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
    if (progress(s) && active.length) {
      openGoal(match(s) || focus || active[0], 'progress')
      return
    }
    const local = localPlan(s)
    if (available && db.ai == null && (local.generic || local.language)) {
      type(s)
      edit({ s, when, selected })
      show('aiChoice')
      return
    }
    await addPlan(s, when, selected, db.ai)
  }
  async function addPlan(s, when, selected, useAI) {
    type('')
    planFor(null)
    const local = localPlan(s)
    let plan = local,
      fallback
    if (useAI && local.steps.length > 1 && !/\bthen\b|→|->|;|\n/i.test(s)) {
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
    if (selected) created.window = selected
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
      goals: [created, ...old.goals],
    }))
    setPage(0)
    setDay(when)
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
    </>
  )
  const calendar = (
    <Calendar
      overview={page === 3}
      {...{ day, setDay, events, now, active: db.goals, jump, openGoal }}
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
      {weekly
        .filter((a) => occurs(a.week, day))
        .map((a) => (
          <button key={a.id} className="event" onClick={() => openGoal(a)}>
            <span>{timeLabel(a.week.time)}</span>
            <i className="line c2" />
            <strong>{a.steps[a.dates.indexOf(day)]?.[0]}</strong>
            {a.history?.[day] ? <Check /> : <ChevronRight />}
          </button>
        ))}
      {schedule.map((e, i) => (
        <button className="event" key={e.id} onClick={() => eventForm(e)}>
          <span>{timeLabel(e.time)}</span>
          <i className={'line c' + (i % 3)} />
          <strong>{e.title}</strong>
          <ChevronRight />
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
    <section className="help panel">
      <h3>A little help</h3>
      {helpOrder.map((i) => (
        <button
          key={i}
          onClick={() =>
            openGoal(focus || active[0], ['stuck', 'restart', 'break'][i])
          }
        >
          <Doodle i={i} />
          {['I’m stuck', 'Help me restart', 'Switch off'][i]}
          <ChevronRight />
        </button>
      ))}
    </section>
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
            {available
              ? 'OpenAI generates checklists from new goal text or workout types and your step size. API usage may cost money.'
              : 'Local planning only. The running server can’t access an API key.'}
          </small>
        </span>
        <input
          aria-label="Enable AI"
          type="checkbox"
          disabled={!available || busy}
          checked={!!db.ai && available}
          onChange={(e) => patch({ ai: e.target.checked })}
        />
      </div>
      <Diagnostics />
      <p>{db.tokens || 0} model tokens recorded · Local steps use none.</p>
      <p>
        Plans and preferences stay in this browser. Voice dictation may use your
        browser’s speech service.
      </p>
      {sample && reset}
      <button className="option" onClick={() => show('erase')}>
        <Trash2 />
        Clear planner data
      </button>
    </>
  )
  const nav = (
    <nav>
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
      <button aria-label="Previous day" onClick={() => setDay(shift(day, -1))}>
        <ChevronLeft />
      </button>
      <button onClick={() => setDay(now)}>Today</button>
      <button aria-label="Next day" onClick={() => setDay(shift(day, 1))}>
        <ChevronRight />
      </button>
    </div>
  )
  if (setup)
    return (
      <Profile
        initial={db.profile}
        preference={db.preference}
        back={() => configure(false)}
        finish={(profile, preference) => {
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
            {...{ available, ai: !!db.ai, onUsage }}
            day={periodDraft ? firstDay(periodDraft, now) : day}
            window={periodDraft}
            small={smallFirst}
            onCancel={() => setPreset(null)}
            onSave={(a) => {
              save((prev) => ({
                ...prev,
                last: now,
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
          <Stuck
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
                      {fmt(day, { weekday: 'long' })}
                      <em>, {fmt(day, { day: 'numeric', month: 'long' })}</em>
                      <svg width="36" height="38" viewBox="0 0 36 38">
                        <path
                          d="M4 17Q6 8 10 3M13 23L26 11M18 31L33 28"
                          stroke="#a98467"
                          strokeWidth="3.3"
                          strokeLinecap="round"
                          fill="none"
                        />
                      </svg>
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
                  <Shortcuts
                    priorities={db.profile?.areas}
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
                      day,
                      now,
                      toggle,
                      openGoal,
                      viewWeek,
                      eventForm,
                      timeLabel,
                    }}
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
                  setDay,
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
                  {agenda}
                  {goalList(
                    goals.filter((a) => tasksOn(a, day).length),
                    (a) => openGoal(a),
                  )}
                </aside>
              </div>
            )}
            {page === 4 && (
              <section className="narrow profile panel">
                <h2>My profile</h2>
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
                <hr />
                {weekly.map(reminders)}
                <h2>What I’ve learned</h2>
                <p>
                  {predicted.why ||
                    (db.stats.regular + db.stats.small === 0
                      ? 'No step history yet.'
                      : 'No clear pattern yet.')}
                </p>
                <p>
                  {db.stats.small} small starts · {db.stats.regular} full steps
                  · {db.stats.restarts} restarts
                </p>
                <label>
                  Step size for new goals
                  <select
                    value={db.preference || ''}
                    onChange={(e) => patch({ preference: e.target.value })}
                  >
                    <option value="">Adaptive</option>
                    <option value="small">Small start</option>
                    <option value="full">Full step</option>
                  </select>
                </label>
                <p>
                  Adaptive mode compares small and full steps by time of day
                  using up to 24 recent check-offs. Examples don’t train it.
                </p>
                <button className="option" onClick={() => show('memory')}>
                  <RotateCcw />
                  Reset behavioral memory
                </button>
                <hr />
                {settings}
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
      {note && !modal && (
        <div className="toast" role="status">
          {note}
        </div>
      )}
      {modal && (
        <Sheet close={close} key={modal}>
          {modal === 'aiChoice' && (
            <div className="replan">
              <h2>Use AI for your plans?</h2>
              <p>
                OpenAI can turn “{draft.s.slice(0, 100)}” into daily sessions
                with a clear result for each day.
              </p>
              <p>
                New goals or workout types and your step size go to OpenAI. API
                charges may apply. Change this anytime in Settings.
              </p>
              {[true, false].map((enable) => (
                <button
                  key={String(enable)}
                  className={enable ? 'primary' : 'keep'}
                  onClick={() => {
                    patch({ ai: enable })
                    close()
                    addPlan(draft.s, draft.when, draft.selected, enable)
                  }}
                >
                  {enable ? 'Enable AI planning' : 'Keep it local'}
                </button>
              ))}
            </div>
          )}
          {modal === 'replan' && g && (
            <Replan
              key={g.id}
              goal={g}
              available={available}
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
                setDay(v.day)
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
          {modal === 'reschedule' && g && (
            <When
              day={g.day}
              value={g.window}
              onCancel={close}
              onSave={(v) => {
                const when = firstDay(v, now)
                update(g, {
                  window: v,
                  day: when,
                  scheduled: undefined,
                  skips: 0,
                })
                setDay(when)
                close()
                notify('Plan updated · ' + labelWindow(v))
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
              {weekly.map(reminders)}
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
              {note && (
                <div className="toast" role="status">
                  {note}
                </div>
              )}
              <Checklist
                goal={g}
                onToggle={toggle}
                onEdit={
                  g.archived
                    ? undefined
                    : (a, i) => {
                        edit({
                          title: a.steps[i][0],
                          minutes: a.steps[i][1],
                          index: i,
                        })
                        show('edit')
                      }
                }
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
                  {reminders(g)}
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
              {g.done.includes(false) && (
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
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!draft.title.trim()) return

                const adjustments = { ...g.adjustments }
                delete adjustments[g.dates?.[draft.index] || draft.index]
                update(g, {
                  adjustments,
                  steps: g.steps.map((s, i) =>
                    draft.index === i
                      ? [
                          draft.title,
                          +draft.minutes,
                          draft.title === s[0] ? s[2] : tiny(draft.title),
                        ]
                      : s,
                  ),
                })
                show('detail')
              }}
            >
              <h2>Edit step</h2>
              {g.week && (
                <p>This changes the session for this weekday every week.</p>
              )}
              <label>
                Action
                <input
                  required
                  value={draft.title}
                  maxLength={180}
                  onChange={(e) => edit({ ...draft, title: e.target.value })}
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
                  onChange={(e) => edit({ ...draft, minutes: e.target.value })}
                />
              </label>
              <button className="primary">Save step</button>
            </form>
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
const recordRuntimeFailure = () =>
  recordClient({ event: 'app', code: 'runtime-error' })
window.addEventListener('error', recordRuntimeFailure)
window.addEventListener('unhandledrejection', recordRuntimeFailure)
createRoot(document.getElementById('root')).render(<App />)
