import { observe, tiny } from './planner.mjs'
import { displayGoal } from './routine.mjs'
import { stepDay, taskKey, taskTime } from './schedule.mjs'

export function taskDraft(goal, index) {
  const day = stepDay(goal, index)
  const key = taskKey(goal, index)
  return {
    index,
    day,
    occurrence: goal.dates?.[index],
    time: taskTime(goal, index),
    inProgress: !!goal.taskOptions?.[key]?.inProgress,
    title: goal.steps[index][0],
    minutes: goal.steps[index][1],
  }
}

export function editTask(goal, draft) {
  const { index, day, inProgress, title, minutes } = draft
  const time = draft.time.slice(0, 5)
  const key = taskKey(goal, index)
  const changes = {
    taskOptions: {
      ...goal.taskOptions,
      [key]: {
        inProgress,
        time: time === (goal.week?.time || '') ? undefined : time,
      },
    },
  }
  if (!goal.week && day !== stepDay(goal, index))
    changes.scheduled = { ...goal.scheduled, [index]: day }

  // Editing just a slot or status must keep any adapted action and its XP.
  const [action, duration, backup] = goal.steps[index]
  if (title !== action || +minutes !== duration) {
    changes.adjustments = { ...goal.adjustments }
    delete changes.adjustments[key]
    changes.steps = [...goal.steps]
    changes.steps[index] = [
      title,
      +minutes,
      title === action ? backup : tiny(title),
    ]
  }
  return changes
}

export function learningFrom(recent) {
  return recent
    .slice(-24)
    .reduce((data, x) => observe(data, x.period, x.small, true), {})
}

function withoutStep(goal, index, today) {
  const keep = goal.steps.map((_, i) => i).filter((i) => i !== index)
  if (!keep.length) return null
  const remaining = (items) => keep.map((i) => items[i])
  const done = remaining(goal.done)
  const reindex = (items) =>
    Object.fromEntries(
      keep.flatMap((i, j) => (items?.[i] == null ? [] : [[j, items[i]]])),
    )
  return {
    ...goal,
    steps: remaining(goal.steps),
    done,
    at: done.filter(Boolean).length,
    finishedOn: done.every(Boolean) ? goal.finishedOn || today : null,
    // Changing the length would redistribute implicit dates across the window.
    scheduled: Object.fromEntries(keep.map((i, j) => [j, stepDay(goal, i)])),
    adjustments: reindex(goal.adjustments),
    taskOptions: reindex(goal.taskOptions),
  }
}

export function deleteTask(db, id, index, day, today) {
  const raw = db.goals.find((a) => a.id === id)
  if (!raw || !Number.isInteger(index)) return db
  const goal = displayGoal(raw, day)
  if (goal.archived || !goal.steps[index] || stepDay(goal, index) !== day)
    return db
  const key = taskKey(goal, index)
  let next
  if (goal.week) {
    // Keep the template and every other week's checkmarks.
    const history = { ...raw.history }
    const adjustments = { ...raw.adjustments }
    delete history[day]
    delete adjustments[day]
    next = {
      ...raw,
      history,
      adjustments,
      taskOptions: { ...raw.taskOptions, [day]: { deleted: true } },
    }
  } else next = withoutStep(goal, index, today)

  const prefix = id + '-'
  const recent = (db.recent || []).flatMap((entry) => {
    if (entry.tag === prefix + key) return []
    if (!goal.week && entry.tag.startsWith(prefix)) {
      const i = Number(entry.tag.slice(prefix.length))
      if (i > index) return [{ ...entry, tag: prefix + (i - 1) }]
    }
    return [entry]
  })
  const stats = { ...db.stats }
  if (goal.done[index]) {
    const check = db.recent?.find((entry) => entry.tag === prefix + key)
    const small =
      check?.small ?? (!!goal.adjustments?.[key] || goal.steps[index][1] <= 3)
    const field = small ? 'small' : 'regular'
    stats[field] = Math.max(0, stats[field] - 1)
  }
  return {
    ...db,
    stats,
    recent,
    learning:
      recent.length === db.recent?.length || !db.recent
        ? db.learning
        : learningFrom(recent),
    goals: db.goals.flatMap((a) => (a !== raw ? [a] : next ? [next] : [])),
  }
}
