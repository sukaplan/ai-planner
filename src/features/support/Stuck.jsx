import React, { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Coffee,
  Footprints,
  Cloud,
  Wind,
  CalendarHeart,
  BatteryLow,
  Smartphone,
  Pencil,
  Shuffle,
  Compass,
  Sprout,
  Layers,
  Feather,
} from 'lucide-react'
import './stuck.css'

const cbt =
  'https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/'
const research = {
  intention: [
    'Gollwitzer & Sheeran · If–then planning',
    'https://doi.org/10.1016/S0065-2601(06)38002-1',
  ],
  routine: [
    'Lally et al. · How habits form',
    'https://doi.org/10.1002/ejsp.674',
  ],
  worry: ['NHS · Problem solving', cbt + 'problem-solving/'],
  action: ['NHS · Starting a task', cbt + 'tackling-your-to-do-list/'],
}
const modes = {
  stuck: {
    label: 'Getting started',
    title: 'How could you',
    accent: 'adjust this step?',
    options: [
      [
        Layers,
        'Choose a smaller finish line',
        'A short attempt can make a large task feel more manageable. Stop after the first concrete move, even if there’s more to do.',
        'action',
        'small',
      ],
      [
        Compass,
        'Find the missing piece',
        'A specific question is easier to answer than a vague worry. Pick one missing detail and decide where to look for it.',
        'worry',
        'unclear',
      ],
      [
        Cloud,
        'Separate a fact from a prediction',
        'What actually happened? What are you afraid it means? Pick one thing you can change. Give the rest permission to wait.',
        'worry',
        'thought',
      ],
      [
        Pencil,
        'Try a rehearsal',
        'Choose a private first attempt. Making the first few minutes low stakes can make it easier to begin. Decide what to polish later.',
        'action',
        'perfect',
      ],
      [
        BatteryLow,
        'Leave a clue for later',
        'One visible reminder can help you pick up the thread. Put what you’ll need somewhere you’ll see it, then take a break.',
        'action',
        'tired',
      ],
    ],
  },
  restart: {
    label: 'Getting back on track',
    title: 'How would you',
    accent: 'like to restart?',
    options: [
      [
        Shuffle,
        'Find a new anchor',
        'What still happens most days? Linking a small action to something familiar can help you remember it even when your schedule shifts.',
        'routine',
        'small',
      ],
      [
        Footprints,
        'Resume with one step',
        'In a habit study, missing one opportunity had little effect on habit formation. Leave the catch-up work aside and choose one manageable action for today.',
        'routine',
        'small',
      ],
      [
        Wind,
        'Describe the gap',
        '“I missed two weeks” describes a gap. “I always fail” predicts your future. What could you try once, without committing to the whole routine?',
        'worry',
        'thought',
      ],
      [
        Feather,
        'Make the return lighter',
        'Pick an action you can finish on a low-energy day. A short attempt gives you a way to see what fits before you commit to more.',
        'action',
        'tired',
      ],
    ],
  },
}
const cues = [
  ['Right after a meal', Coffee, 'I finish my next meal'],
  ['When I open my planner', CalendarHeart, 'I open my planner tomorrow'],
  ['At my next break', Sprout, 'I take my next break'],
  ['When I put my phone down', Smartphone, 'I put my phone down'],
  ['Choose my own moment', Pencil, ''],
]

function suggestion(step, type) {
  const [name, , tiny] = step
  if (type === 'unclear')
    return 'Write down one question about “' + name.slice(0, 80) + '”'
  if (type === 'tired') {
    if (/gym|exercise|walk|workout|run\b|train|stretch/i.test(name))
      return 'Set out comfortable clothes for the next session'
    if (/job|role|application|CV/i.test(name))
      return 'Bookmark one job posting to revisit'
    if (/sketch|paint|draw/i.test(name))
      return 'Leave a pencil and paper where I’ll see them'
    return 'Put one thing I need for “' + name.slice(0, 70) + '” within reach'
  }
  if (type === 'perfect' && /write|draft|CV|sketch|draw|outline/i.test(name))
    return 'Make a rough first pass without editing'
  if (tiny && !/just one minute on this step/i.test(tiny)) return tiny
  return 'Spend two minutes on “' + name.slice(0, 80) + '”'
}

function Sources({ source, planning }) {
  return (
    <div className="reset-sources" aria-label="Sources">
      {[...new Set(planning ? [source, 'intention'] : [source])].map((key) => (
        <a
          key={key}
          href={research[key][1]}
          rel="noopener noreferrer"
          target="_blank"
        >
          {research[key][0]} <ArrowUpRight />
        </a>
      ))}
    </div>
  )
}

export default function Stuck({
  goals = [],
  initialId,
  onClose,
  onBack,
  onApply,
  mode = 'stuck',
}) {
  const [selection, select] = useState({ id: initialId })
  const [answer, choose] = useState(null)
  const [cue, setCue] = useState(null)
  const [action, setAction] = useState('')
  const [minutes, setMinutes] = useState(2)
  const config = modes[mode]
  const active = goals.filter((g) => g.steps.some((_, i) => !g.done?.[i]))
  const goal = active.find((g) => g.id === selection.id) || active[0]
  const index =
    goal &&
    selection.id === goal.id &&
    goal.steps[selection.index] &&
    !goal.done?.[selection.index]
      ? selection.index
      : goal && goal.steps.findIndex((_, i) => !goal.done?.[i])
  const step = goal && goal.steps[index]
  const final = !!answer && cue !== null
  const options = answer ? cues : config.options
  const title = !answer
    ? [config.title, config.accent]
    : !final
      ? mode === 'restart'
        ? ['When could', 'you return?']
        : ['When could', 'you start?']
      : ['Your', 'next move']
  const intention =
    'If ' +
    (cue || '').trim().replace(/[,\.]+$/, '') +
    ', then I’ll ' +
    action
      .trim()
      .replace(/^./, (c) => c.toLowerCase())
      .replace(/[.]+$/, '') +
    '.'
  function reset() {
    choose(null)
    setCue(null)
  }
  function next(option) {
    choose(option)
    if (step) {
      setAction(suggestion(step, option[4]))
      setMinutes(Math.min(2, step[1]) || 2)
    }
  }
  function apply(event) {
    event.preventDefault()
    if (action.trim() && cue.trim())
      onApply({
        id: goal.id,
        index,
        action: action.trim(),
        minutes: Number(minutes),
        cue: intention,
      })
  }
  return (
    <section className="reset-page">
      <div className="between reset-bar">
        <button
          onClick={() =>
            cue !== null ? setCue(null) : answer ? reset() : onBack()
          }
        >
          <ArrowLeft />
          Back
        </button>
        <div
          aria-label={'Step ' + (cue !== null ? 3 : answer ? 2 : 1) + ' of 3'}
        >
          {[1, 2, 3].map((n) => (
            <i
              key={n}
              className={
                n <= (cue !== null ? 3 : answer ? 2 : 1) ? 'inked' : ''
              }
            />
          ))}
        </div>
        <button onClick={onClose}>Close</button>
      </div>
      <div className="reset-spread">
        <div>
          <p className="reset-label">{config.label}</p>
          <h1 aria-live="polite">
            {title[0]} <em>{title[1]}</em>
          </h1>
          {goal && !answer && (
            <div className="reset-selector">
              <label>
                Goal
                <select
                  value={goal.id}
                  onChange={(e) => select({ id: e.target.value })}
                >
                  {active.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Step
                <select
                  value={index}
                  onChange={(e) =>
                    select({ id: goal.id, index: Number(e.target.value) })
                  }
                >
                  {goal.steps.map(
                    ([text], i) =>
                      !goal.done?.[i] && (
                        <option key={i} value={i}>
                          {text}
                        </option>
                      ),
                  )}
                </select>
              </label>
            </div>
          )}
          {answer && (
            <div className="reset-note">
              <img src="/brand.svg" alt="" />
              <h2>{answer[1]}</h2>
              <p>{answer[2]}</p>
              {step && (
                <small>
                  {goal.title} · {step[0]}
                </small>
              )}
            </div>
          )}
        </div>
        <div className="reset-right">
          {!final && (
            <div className="reset-options">
              {options.map((option) => {
                const [label, Icon, value] = answer
                  ? option
                  : [option[1], option[0]]
                return (
                  <button
                    key={label}
                    onClick={() => (answer ? setCue(value) : next(option))}
                  >
                    <span>
                      <Icon />
                    </span>
                    {label}
                    <ChevronRight />
                  </button>
                )
              })}
            </div>
          )}
          {final && goal && (
            <form onSubmit={apply} className="reset-form">
              <label>
                If
                <input
                  autoFocus={!cue}
                  maxLength={65}
                  placeholder="I sit down at my desk"
                  required
                  value={cue}
                  onChange={(e) => setCue(e.target.value)}
                />
              </label>
              <label>
                Then I’ll
                <textarea
                  required
                  maxLength={120}
                  value={action}
                  onChange={(e) => setAction(e.target.value)}
                />
              </label>
              <label className="reset-minutes">
                Minutes
                <input
                  type="number"
                  required
                  min={1}
                  max={60}
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                />
              </label>
              <p>
                {mode === 'restart'
                  ? 'Try this at your next opportunity. Leave missed sessions behind.'
                  : 'This changes only the selected step.'}
              </p>
              <button
                className="primary"
                disabled={!cue.trim() || !action.trim()}
              >
                Apply to my plan
                <ArrowRight />
              </button>
            </form>
          )}
          {final && <Sources source={answer[3]} planning />}
        </div>
      </div>
    </section>
  )
}
