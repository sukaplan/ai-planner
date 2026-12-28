import React, { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { fmt } from '../../lib/planner.mjs'
import { stepDay } from '../../lib/schedule.mjs'
import { requestPlan, aiMessage, replaceable } from '../../services/ai.mjs'
import './replan.css'

export default function Replan({
  goal,
  small,
  available,
  onUsage,
  apply,
  cancel,
}) {
  const [context, setContext] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)
  const slots = replaceable(goal)
  async function generate(e) {
    e.preventDefault()
    if (!available || pending) return
    setPending(true)
    setError('')
    try {
      const text = [goal.title, context.trim()].filter(Boolean).join('\n')
      const plan = await requestPlan(text, small, slots.length)
      onUsage(plan.tokens)
      setPreview(plan.steps)
    } catch (e) {
      setError(e.message)
    } finally {
      setPending(false)
    }
  }
  return (
    <div className="replan">
      <h2>{preview ? 'Review your sessions' : 'Plan with AI'}</h2>
      <strong>{goal.title}</strong>
      {preview ? (
        <>
          <ol>
            {preview.map(([action, min], i) => (
              <li key={i}>
                <small>
                  {fmt(stepDay(goal, slots[i]))} · {min} min
                </small>
                {action}
              </li>
            ))}
          </ol>
          <button
            className="primary"
            onClick={() =>
              apply(goal.steps.map((s, i) => preview[slots.indexOf(i)] || s))
            }
          >
            Use these sessions
          </button>
        </>
      ) : (
        <form onSubmit={generate}>
          <label>
            What should the plan take into account? (optional)
            <textarea
              disabled={pending}
              value={context}
              maxLength={400}
              onChange={(e) => setContext(e.target.value)}
              placeholder={
                goal.category === 'Learning' || /language/i.test(goal.title)
                  ? 'Beginner Spanish for travel, 15 minutes a day'
                  : 'Your experience, available time or materials'
              }
            />
          </label>
          <p>
            OpenAI gets the goal title, your note, step size and session count.
            API charges may apply.
          </p>
          <p>
            Review {slots.length} {slots.length === 1 ? 'session' : 'sessions'}{' '}
            before replacing any steps. Completed and adapted steps stay in
            place.
          </p>
          {(!available || error) && (
            <p role="alert" className="callout">
              {aiMessage(!available ? 'unavailable' : error)} Your plan is
              unchanged.
            </p>
          )}
          <button className="primary" disabled={!available || pending}>
            <Sparkles />
            {pending ? 'Planning…' : error ? 'Try again' : 'Generate sessions'}
          </button>
        </form>
      )}
      <button className="keep" onClick={cancel}>
        Keep current plan
      </button>
    </div>
  )
}
