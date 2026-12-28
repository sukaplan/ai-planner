import { shift } from './planner.mjs'
import { occurs } from './routine.mjs'

// Give each action one date. Long windows stay flexible, with no repeat obligations.
export function stepDay(goal, index) {
  if (goal.week) return goal.dates[index]
  if (goal.scheduled?.[index]) return goal.scheduled[index]
  const start = goal.day
  if (!goal.window || goal.window.kind === 'day' || goal.steps.length === 1)
    return start
  const days = Math.max(
    0,
    (Date.parse(goal.window.end) - Date.parse(start)) / 86400000,
  )
  return shift(
    start,
    Math.floor(index * Math.min(7, days / (goal.steps.length - 1))),
  )
}

export function tasksOn(goal, day) {
  if (goal.week && !occurs(goal.week, day)) return []
  return goal.steps.flatMap((_, i) => (stepDay(goal, i) === day ? [i] : []))
}
