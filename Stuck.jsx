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
  Hand,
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
  hands: [
    'NHS · Skin picking',
    'https://www.nhs.uk/mental-health/conditions/skin-picking-disorder/',
  ],
  phone: [
    'Self-control and smartphone use · Experiment',
    'https://www.sciencedirect.com/science/article/pii/S0014292121002269',
  ],
}
const modes = {
  stuck: {
    label: 'Getting started',
    title: 'What’s getting',
    accent: 'in the way?',
    options: [
      [
        'It feels too big',
        Layers,
        'Choose a smaller finish line',
        'A short attempt can make a large task feel more manageable. Stop after the first concrete move, even if there’s more to do.',
        'action',
        'small',
      ],
      [
        'I don’t know where to start',
        Compass,
        'Find the missing piece',
        'A specific question is easier to answer than a vague worry. Pick one missing detail and decide where to look for it.',
        'worry',
        'unclear',
      ],
      [
        'I’m overthinking it',
        Cloud,
        'Separate a fact from a prediction',
        'What actually happened? What are you afraid it means? Pick one thing you can change. Give the rest permission to wait.',
        'worry',
        'thought',
      ],
      [
        'I want it to be perfect',
        Pencil,
        'Try a rehearsal',
        'Choose a private first attempt. Making the first few minutes low stakes can make it easier to begin. Decide what to polish later.',
        'action',
        'perfect',
      ],
      [
        'I’m low on energy',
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
    title: 'What changed',
    accent: 'since last time?',
    options: [
      [
        'My routine changed',
        Shuffle,
        'Find a new anchor',
        'What still happens most days? Linking a small action to something familiar can help you remember it even when your schedule shifts.',
        'routine',
        'small',
      ],
      [
        'I feel too far behind',
        Footprints,
        'Resume with one step',
        'In a habit study, missing one opportunity had little effect on habit formation. Leave the catch-up work aside and choose one manageable action for today.',
        'routine',
        'small',
      ],
      [
        'I keep thinking I’ve failed',
        Wind,
        'Describe the gap',
        '“I missed two weeks” describes a gap. “I always fail” predicts your future. What could you try once, without committing to the whole routine?',
        'worry',
        'thought',
      ],
      [
        'I have less energy now',
        Feather,
        'Make the return lighter',
        'Pick an action you can finish on a low-energy day. A short attempt gives you a way to see what fits before you commit to more.',
        'action',
        'tired',
      ],
    ],
  },
  break: {
    label: 'Switching off',
    title: 'What would',
    accent: 'help right now?',
    options: [
      [
        'I keep scrolling',
        Smartphone,
        'Give scrolling an endpoint',
        'Close the feed and put your phone out of reach. Look out a window or get a drink. Setting a limit ahead of time can help interrupt automatic phone use.',
        'phone',
        'If I reopen the feed without deciding to, I’ll set my phone down and get a drink.',
      ],
      [
        'I’m picking at my skin',
        Hand,
        'Give your hands another job',
        'Step away from the mirror. Hold a soft object with both hands. This gives your hands something else to do when the urge shows up. If picking causes wounds or distress, consider talking to a clinician.',
        'hands',
        'If my hand moves toward a spot, I’ll reach for a soft cloth instead.',
      ],
      [
        'My thoughts keep looping',
        Cloud,
        'Set down the question',
        'Is there one practical action you can take? If so, name it and decide when to come back to it. If the thought is a prediction, let it wait while you notice three sounds around you.',
        'worry',
        'If the thought comes back, I’ll ask whether anything has changed before I revisit it.',
      ],
      [
        'I need a quiet moment',
        Coffee,
        'Choose a stopping place',
        'Give yourself a clear pause. Put the task out of sight, settle your feet on the floor and take a sip of water. Choose a familiar moment to check in again.',
        'intention',
        'If I finish my drink, I’ll check whether I want to rest a little longer.',
      ],
    ],
  },
}
const breaks = [
  [
    'A minute or two',
    Feather,
    'Take one small pause now. Stop after a single repetition.',
  ],
  [
    'About ten minutes',
    Coffee,
    'Leave the screen behind for this break. Give yourself time for a drink or a change of scenery before checking in again.',
  ],
  [
    'As long as I need',
    Wind,
    'Let the next natural change in your day, like a meal or arriving home, be your check-in point.',
  ],
]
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
  onApply,
  mode = 'stuck',
}) {
  const [selection, select] = useState({ id: initialId })
  const [answer, choose] = useState(null)
  const [cue, setCue] = useState(null)
  const [action, setAction] = useState('')
  const [minutes, setMinutes] = useState(2)
  const config = modes[mode]
  const pause = mode === 'break'
  const active = goals.filter((g) => g.steps.some((_, i) => !g.done?.[i]))
  const goal =
    !pause && (active.find((g) => g.id === selection.id) || active[0])
  const index =
    goal &&
    selection.id === goal.id &&
    goal.steps[selection.index] &&
    !goal.done?.[selection.index]
      ? selection.index
      : goal && goal.steps.findIndex((_, i) => !goal.done?.[i])
  const step = goal && goal.steps[index]
  const final = !!answer && cue !== null
  const options = !answer
    ? config.options
    : pause
      ? breaks
      : goal
        ? cues
        : cues.slice(0, -1)
  const alternative = {
    small: 'spend two minutes on the easiest part',
    unclear: 'write down one missing detail',
    thought: 'write one fact and choose one thing I can change',
    perfect: 'make a rough draft privately',
    tired: 'put one thing I need within reach',
  }
  const title = !answer
    ? [config.title, config.accent]
    : !final
      ? pause
        ? ['How much time', 'do you have?']
        : mode === 'restart'
          ? ['When could', 'you return?']
          : ['When could', 'you start?']
      : goal
        ? ['Your', 'next move']
        : ['A moment', 'to reset']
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
      setAction(suggestion(step, option[5]))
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
            cue !== null ? setCue(null) : answer ? reset() : onClose()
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
              <h2>{answer[2]}</h2>
              <p>{answer[3]}</p>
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
                const [label, Icon, value] = option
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
          {final && !goal && (
            <div className="reset-rest">
              <Feather />
              <h2>
                {pause
                  ? answer[5]
                  : 'If ' + cue + ', then I’ll ' + alternative[answer[5]] + '.'}
              </h2>
              {pause && <p>{cue}</p>}
              <button className="primary" onClick={onClose}>
                Back to planner
                <ArrowRight />
              </button>
            </div>
          )}
          {final && <Sources source={answer[4]} planning />}
        </div>
      </div>
    </section>
  )
}
