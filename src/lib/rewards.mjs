import { datesFor, occurs, weekday } from './routine.mjs'
import { shift } from './planner.mjs'

// Keep a single schedule per revision so Week and XP agree on past sessions.
export function preserveWorkoutWeeks(old, week, now) {
  if (!old?.week) return
  const previous = old.pastWeeks || []
  if (
    old.week.days.join() === week.days.join() &&
    old.week.kinds?.join() === week.kinds?.join() &&
    old.week.time === week.time
  )
    return old.pastWeeks
  const offset = (weekday(now) - weekday(old.week.start) + 7) % 7
  const start = shift(now, -offset)
  const dates = datesFor(old.week, now).filter(
    (d) =>
      (!old.week.end || d <= old.week.end) && !old.taskOptions?.[d]?.deleted,
  )
  const alreadyEarned = dates.length && dates.every((d) => old.history?.[d])
  const through = shift(start, alreadyEarned ? 6 : -1)
  if (through < old.week.start || through <= previous.at(-1)?.through)
    return old.pastWeeks
  return [
    ...previous,
    {
      through,
      days: old.week.days,
      kinds: old.week.kinds,
      time: old.week.time,
      steps: old.steps,
    },
  ]
}

// Score the saved checkmarks, never click events or a particular calendar view.
// That makes checking, undoing and rechecking a step worth exactly one step.
export function rewards(goals = []) {
  const threshold = 100
  let steps = 0
  let finishedGoals = 0
  let finishedWeeks = 0
  let adapted = false

  for (const goal of goals) {
    if (goal.demo) continue
    if (!goal.week) {
      const total = goal.steps.length
      let count = 0
      for (let index = 0; index < total; index++) {
        const done = goal.done ? goal.done[index] : index < goal.at
        if (!done) continue
        count++
        if (goal.adjustments?.[index]) adapted = true
      }
      steps += count
      if (total && count === total) finishedGoals++
      continue
    }

    const { week, history = {} } = goal
    for (const day of Object.keys(history)) {
      if (!history[day]) continue
      // A previously logged session still counts if the schedule changes.
      steps++
      if (goal.adjustments?.[day]) adapted = true
      const past = goal.pastWeeks?.find((w) => day <= w.through)
      const routine = past ? { ...week, days: past.days } : week
      if (!occurs(routine, day)) continue

      // Check the bonus only on one designated date per cycle. Include just
      // the scheduled sessions inside the plan, even in a short final week.
      const dates = datesFor(routine, day).filter(
        (d) => (!week.end || d <= week.end) && !goal.taskOptions?.[d]?.deleted,
      )
      if (day === dates[0] && dates.every((d) => history[d])) finishedWeeks++
    }
  }

  const finished = finishedGoals + finishedWeeks
  const xp = steps * 10 + finished * 25
  return {
    xp,
    level: 1 + Math.floor(xp / threshold),
    into: xp % threshold,
    threshold,
    steps,
    finished,
    badges: [
      {
        title: 'First step',
        description: 'Complete one step of any plan.',
        earned: steps > 0,
        icon: 'Sprout',
      },
      {
        title: 'On my terms',
        description: 'Finish a step you adapted to fit your day.',
        earned: adapted,
        icon: 'Feather',
      },
      {
        title: 'Finish line',
        description: 'Complete a goal from start to finish.',
        earned: finishedGoals > 0,
        icon: 'Flag',
      },
      {
        title: 'A week in motion',
        description: 'Complete every planned session in one week.',
        earned: finishedWeeks > 0,
        icon: 'CalendarCheck',
      },
      {
        title: 'Little by little',
        description: 'Take ten steps at your own pace.',
        earned: steps >= 10,
        icon: 'Footprints',
      },
      {
        title: 'In bloom',
        description: 'Finish three goals or weekly plans in any combination.',
        earned: finished >= 3,
        icon: 'Flower2',
      },
    ],
  }
}

// Reward snapshots include all plans. A single check can unlock several badges.
export function newAchievements(before, after) {
  const badges = after.badges.filter(
    (badge, i) => badge.earned && !before.badges[i].earned,
  )
  const level = after.level > before.level ? after.level : null
  if (!badges.length && !level) return null
  return { badges, level, gain: after.xp - before.xp }
}
