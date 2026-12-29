import React, { useState, useRef, useEffect } from 'react'
import {
  ArrowLeft,
  ChevronRight,
  Sprout,
  RotateCcw,
  Hand,
  Cloud,
  BatteryLow,
  Layers,
  Focus,
  Compass,
  Pin,
  PinOff,
} from 'lucide-react'
import Stuck from './Stuck.jsx'
import { exercises } from './exercises.mjs'
import { practice } from './practice.mjs'
import './help.css'

const icons = {
  stuck: Sprout,
  restart: RotateCcw,
  break: Hand,
  rumination: Cloud,
  energy: BatteryLow,
  overwhelm: Layers,
  focus: Focus,
  motivation: Compass,
}

export function HelpMenu({ preferred, open }) {
  const [expanded, expand] = useState(false)
  const keys = Object.keys(exercises).sort(
    (a, b) => Number(b === preferred) - Number(a === preferred),
  )
  return (
    <section className="help panel">
      <div className="help-heading">
        <h3>A little help</h3>
        <button aria-expanded={expanded} onClick={() => expand(!expanded)}>
          {expanded ? 'Show less' : 'See all'}
        </button>
      </div>
      {keys.slice(0, expanded ? keys.length : 3).map((key) => {
        const Icon = icons[key]
        return (
          <button key={key} className="help-link" onClick={() => open(key)}>
            <Icon />
            {exercises[key].label}
            <ChevronRight />
          </button>
        )
      })}
    </section>
  )
}

export function HelpGuide({
  mode,
  goals,
  initialId,
  onApply,
  onClose,
  pin,
  pinned,
  otherPin,
}) {
  const guide = exercises[mode]
  const Icon = icons[mode]
  const [page, go] = useState(0)
  const [choice, choose] = useState(null)
  const [option, select] = useState(null)
  const [note, write] = useState('')
  const [answers, setAnswers] = useState([])
  const [from, setFrom] = useState(3)
  const [editingFrom, setEditingFrom] = useState(3)
  const prompts = practice[mode]
  const prompt = page >= 6 && page <= 8 ? prompts[page - 6] : null
  const pinButton = (
    <button className="guide-pin" onClick={() => pin(pinned ? '' : mode)}>
      {pinned ? <PinOff /> : <Pin />}
      {pinned
        ? 'Unpin from Today'
        : otherPin
          ? 'Replace pinned guide on Today'
          : 'Pin to Today'}
    </button>
  )
  const title = useRef(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    title.current?.focus({ preventScroll: true })
  }, [page])
  if (page === 5)
    return (
      <Stuck
        goals={goals}
        initialId={initialId}
        mode={mode === 'restart' ? 'restart' : 'stuck'}
        onClose={onClose}
        onBack={() => go(editingFrom)}
        onApply={onApply}
      />
    )
  const heading =
    prompt?.[0] ||
    [
      guide.question,
      'Take a moment',
      guide.second,
      'Try this',
      'Did anything shift?',
      null,
      null,
      null,
      null,
      'Try a different approach',
      'What helped?',
    ][page]
  const canAdjust = goals.some((goal) => goal.done.some((done) => !done))
  return (
    <section className="help-guide">
      <div className="guide-nav">
        <button
          onClick={() =>
            page
              ? go({ 4: from, 6: 3, 9: 4, 10: 4 }[page] ?? page - 1)
              : onClose()
          }
        >
          <ArrowLeft />
          Back
        </button>
        <button onClick={onClose}>Close</button>
      </div>
      <article className="guide-paper" key={page}>
        <div className="guide-kicker">
          <Icon />
          {guide.label}
        </div>
        <h1 tabIndex={-1} ref={title}>
          {heading}
        </h1>
        {page === 0 && pinButton}
        {(page === 0 || page === 2) && (
          <div className="guide-options">
            {(page === 0 ? guide.choices : guide.options).map((item) => (
              <button
                key={item.label}
                onClick={() => {
                  if (page === 0) {
                    if (item !== choice) {
                      write('')
                      setAnswers([])
                    }
                    choose(item)
                  } else select(item)
                  go(page + 1)
                }}
              >
                {item.label}
                <ChevronRight />
              </button>
            ))}
          </div>
        )}
        {page === 1 && (
          <>
            <p>{guide.pause}</p>
            <button className="primary" onClick={() => go(2)}>
              Continue
            </button>
          </>
        )}
        {page === 3 && (
          <>
            <p>{choice.practice}</p>
            <p>{option.tip}</p>
            <details>
              <summary>Why this helps</summary>
              <p>{choice.why}</p>
              <a
                href={choice.url || guide.url}
                target="_blank"
                rel="noreferrer"
              >
                {choice.source || guide.source}
              </a>
            </details>
            <div className="guide-options">
              <button className="primary" onClick={() => go(6)}>
                Walk me through it <ChevronRight />
              </button>
              {canAdjust && (
                <button
                  onClick={() => {
                    setEditingFrom(3)
                    go(5)
                  }}
                >
                  Adjust a task
                  <ChevronRight />
                </button>
              )}
              <button
                onClick={() => {
                  setFrom(3)
                  go(4)
                }}
              >
                Check in
                <ChevronRight />
              </button>
            </div>
          </>
        )}
        {prompt && (
          <>
            <p>{prompt[1]}</p>
            <label>
              Reflection {page - 5} of 3 · optional
              <textarea
                key={page}
                maxLength={500}
                autoComplete="off"
                spellCheck={false}
                value={answers[page - 6] || ''}
                placeholder={prompt[2]}
                onChange={(e) => {
                  const next = answers.slice()
                  next[page - 6] = e.target.value
                  setAnswers(next)
                }}
              />
            </label>
            <small>
              You can answer in your head. Writing clears when you leave.
            </small>
            <button
              className="primary"
              onClick={() => {
                if (page === 8) {
                  setFrom(8)
                  go(4)
                } else go(page + 1)
              }}
            >
              {page === 8 ? 'Check in' : 'Continue'}
            </button>
          </>
        )}
        {page === 4 && (
          <div className="guide-options">
            <button onClick={() => go(10)}>
              Yes, a little <ChevronRight />
            </button>
            <button onClick={() => go(9)}>
              I’m still struggling <ChevronRight />
            </button>
            <button
              onClick={() => {
                write('')
                setAnswers([])
                go(0)
              }}
            >
              Try another answer
            </button>
            <button onClick={onClose}>Finish here</button>
          </div>
        )}
        {(page === 9 || page === 10) && (
          <>
            {page === 9 ? (
              <p>{prompts[3]}</p>
            ) : (
              <>
                <p>Think of one cue that would remind you to use this again.</p>
                {answers[2] && <p className="guide-reflection">{answers[2]}</p>}
                <label>
                  Next time (optional)
                  <textarea
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={320}
                    value={note}
                    onChange={(e) => write(e.target.value)}
                    placeholder="When I notice … I’ll try …"
                  />
                </label>
                <small>
                  Only the guide can be pinned. Your writing clears when you
                  leave.
                </small>
              </>
            )}
            <div className="guide-options">
              {canAdjust && (
                <button
                  onClick={() => {
                    setEditingFrom(page)
                    go(5)
                  }}
                >
                  Adjust a task <ChevronRight />
                </button>
              )}
              {pinButton}
              <button className="primary" onClick={onClose}>
                Finish here
              </button>
            </div>
          </>
        )}
      </article>
    </section>
  )
}
