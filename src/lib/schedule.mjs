import { shift } from './planner.mjs'
import { displayGoal, occurs } from './routine.mjs'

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
  if (
    goal.week &&
    (!occurs(goal.week, day) || goal.taskOptions?.[day]?.deleted)
  )
    return []
  return goal.steps.flatMap((_, i) => (stepDay(goal, i) === day ? [i] : []))
}

// One-off tasks use step indices. Weekly changes belong to a single local date.
export const taskKey = (goal, i) => (goal.week ? goal.dates[i] : i)
export const taskTime = (goal, i) =>
  goal.taskOptions?.[taskKey(goal, i)]?.time ?? goal.week?.time ?? ''

export function dayRows(goals, day) {
  const groups = { active: [], todo: [], done: [] }
  for (const a of goals) {
    for (const i of tasksOn(a, day)) {
      const key = taskKey(a, i)
      const status = a.done[i]
        ? 'done'
        : a.taskOptions?.[key]?.inProgress
          ? 'active'
          : 'todo'
      groups[status].push({ a, i, status, time: taskTime(a, i) })
    }
  }
  return Object.values(groups).flatMap((rows) =>
    rows.sort((a, b) => (a.time || '24:00').localeCompare(b.time || '24:00')),
  )
}

export function entries(k, goals, events) {
  const items = events
    .filter((e) => e.day === k)
    .map((event) => ({ event, time: event.time }))
  for (const raw of goals) {
    const goal = displayGoal(raw, k)
    for (const i of tasksOn(goal, k)) {
      const [action, minutes] = goal.steps[i]
      const adjusted = goal.adjustments?.[goal.dates?.[i] || i]
      items.push({
        goal,
        i,
        action: adjusted?.action || action,
        minutes: adjusted?.minutes || minutes,
        done: goal.done[i],
        time: taskTime(goal, i),
      })
    }
  }
  const order = (item) => item.time || (item.event ? '' : '24:00')
  return items.sort((a, b) => order(a).localeCompare(order(b)))
}
