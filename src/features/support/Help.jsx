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
} from 'lucide-react'
import Stuck from './Stuck.jsx'
import { exercises } from './exercises.mjs'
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
}) {
  const guide = exercises[mode]
  const Icon = icons[mode]
  const [page, go] = useState(0)
  const [choice, choose] = useState(null)
  const [option, select] = useState(null)
  const [note, write] = useState('')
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
        onBack={() => go(3)}
        onApply={onApply}
      />
    )
  const heading = [
    guide.question,
    'Take a moment',
    guide.second,
    'Try this',
    'Did this help?',
  ][page]
  const canAdjust = goals.some((goal) => goal.done.some((done) => !done))
  return (
    <section className="help-guide">
      <div className="guide-nav">
        <button onClick={() => (page ? go(page - 1) : onClose())}>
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
        {(page === 0 || page === 2) && (
          <div className="guide-options">
            {(page === 0 ? guide.choices : guide.options).map((item) => (
              <button
                key={item.label}
                onClick={() => {
                  if (page === 0) {
                    if (item !== choice) write('')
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
            {mode === 'rumination' && (
              <label>
                What would be a fairer thought? (optional)
                <textarea
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={320}
                  value={note}
                  onChange={(e) => write(e.target.value)}
                  placeholder="Cleared when you leave this guide"
                />
              </label>
            )}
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
              {canAdjust && (
                <button onClick={() => go(5)}>
                  Adjust a task
                  <ChevronRight />
                </button>
              )}
              <button onClick={() => go(4)}>
                Finish here
                <ChevronRight />
              </button>
            </div>
          </>
        )}
        {page === 4 && (
          <div className="guide-options">
            <button
              onClick={() => {
                pin(pinned ? '' : mode)
                onClose()
              }}
            >
              {pinned
                ? 'Unpin this guide'
                : 'Yes, pin this guide on this device'}
            </button>
            <button
              onClick={() => {
                write('')
                go(0)
              }}
            >
              Try another answer
            </button>
            <button onClick={onClose}>Skip</button>
          </div>
        )}
      </article>
    </section>
  )
}
