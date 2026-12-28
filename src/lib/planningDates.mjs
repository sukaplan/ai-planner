import { shift } from './planner.mjs'

// Calendar keys are local YYYY-MM-DD dates. Both endpoints are inclusive.
export function planningDates(start, window, today) {
  const original = window?.day || start
  const end = window?.end || original
  if (end < today) {
    return { record: window || { kind: 'day', day: original, end } }
  }
  if (original >= today) return { day: original, window }
  return {
    day: today,
    startedOn: original,
    window: { kind: 'range', day: today, end },
  }
}

// The elapsed part of an ongoing plan is context, never inferred check-offs.
export function startRecord(goal, today) {
  if (!goal.startedOn || goal.startedOn >= today) return null
  const end = shift(today, -1)
  return {
    id: goal.id,
    kind: goal.startedOn === end ? 'day' : 'range',
    day: goal.startedOn,
    end,
    text: goal.title,
    started: true,
  }
}
