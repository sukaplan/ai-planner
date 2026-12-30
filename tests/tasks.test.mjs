import test from 'node:test'
import assert from 'node:assert/strict'
import { slotLabel } from '../src/lib/dates.mjs'
import { displayGoal, score } from '../src/lib/routine.mjs'
import { dayGroups, stepDay, taskTime, tasksOn } from '../src/lib/schedule.mjs'
import { deleteTask, editTask, taskDraft } from '../src/lib/tasks.mjs'
import { rewards, newAchievements } from '../src/lib/rewards.mjs'
import { reminderPlan } from '../src/lib/reminderPlan.mjs'
import { due } from '../server/push.mjs'

const day = '2027-01-04'
const second = '2027-01-06'
const goal = {
  id: 'one',
  day,
  title: 'Notes',
  steps: [
    ['Read', 15],
    ['Write', 25],
    ['Review', 10],
  ],
  done: [false, true, true],
  taskOptions: { 1: { time: '09:00' }, 2: { time: '11:30' } },
  adjustments: { 2: { action: 'Check', minutes: 3, cue: 'At lunch' } },
  window: { kind: 'range', day, end: '2027-01-08' },
}
const workout = {
  id: 'two',
  day,
  title: 'Train',
  week: {
    start: day,
    end: '2027-01-13',
    days: [0, 2],
    kinds: [1, 2],
    time: '12:00',
  },
  steps: [
    ['Walk', 20],
    ['Yoga', 30],
  ],
  history: { [day]: true, [second]: true },
}
const db = {
  goals: [goal, workout],
  stats: { small: 1, regular: 3, restarts: 0 },
  recent: [
    { tag: 'one-1', period: 'morning', small: false },
    { tag: 'one-2', period: 'afternoon', small: true },
  ],
}
const persisted = (data) => JSON.parse(JSON.stringify(data))

test('delete one step without moving its siblings or transferring their completion, adjustments, time or activity', () => {
  const before = structuredClone(db)
  const result = persisted(deleteTask(db, 'one', 1, second, day))
  assert.deepEqual(db, before)
  const [after, other] = result.goals
  assert.deepEqual(other, workout)
  assert.deepEqual(after.steps, [goal.steps[0], goal.steps[2]])
  assert.deepEqual(after.done, [false, true])
  assert.equal(after.at, 1)
  assert.equal(after.finishedOn, null)
  assert.deepEqual(after.adjustments, { 1: goal.adjustments[2] })
  assert.deepEqual(after.taskOptions, { 1: goal.taskOptions[2] })
  assert.equal(stepDay(after, 1), '2027-01-08')
  assert.deepEqual(result.recent, [{ ...db.recent[1], tag: 'one-1' }])
  assert.deepEqual(result.learning, { afternoon: [0, 0, 1, 0] })
  assert.equal(result.stats.regular, 2)
  assert.equal(rewards(result.goals).xp, rewards(db.goals).xp - 10)
})

test('legacy at-based plan keeps implicit dates and explicit overrides when the first task is removed', () => {
  const legacy = {
    ...goal,
    done: undefined,
    at: 2,
    scheduled: { 2: '2027-01-11' },
  }
  const result = deleteTask({ ...db, goals: [legacy] }, 'one', 0, day, day)
    .goals[0]
  assert.deepEqual(result.done, [true, false])
  assert.equal(stepDay(result, 0), second)
  assert.equal(stepDay(result, 1), '2027-01-11')
  assert.equal(taskTime(result, 0), '09:00')
  assert.equal(deleteTask(db, 'unknown', 0, day, day), db)
  assert.equal(deleteTask(db, 'one', 1, day, day), db)
})

test('deleting the only task removes the goal and its XP', () => {
  const single = { ...goal, steps: [goal.steps[0]], done: [true] }
  const result = deleteTask({ ...db, goals: [single] }, 'one', 0, day, day)
  assert.deepEqual(result.goals, [])
  assert.equal(rewards(result.goals).xp, 0)
})

test('editing only time retains adapted actions, supports clearing and overnight slots', () => {
  const draft = { ...taskDraft(goal, 2), day, time: '23:55' }
  const edited = persisted({ ...goal, ...editTask(goal, draft) })
  assert.deepEqual(edited.adjustments, goal.adjustments)
  assert.equal(stepDay(edited, 2), day)
  assert.equal(taskTime(edited, 2), '23:55')
  assert.equal(slotLabel(taskTime(edited, 2), 10), '11:55 PM–12:05 AM (+1)')
  const cleared = persisted({
    ...edited,
    ...editTask(edited, { ...draft, time: '' }),
  })
  assert.equal(taskTime(cleared, 2), '')
  assert.equal(taskTime(cleared, 1), '09:00')
  assert.equal(slotLabel('', 10), '')
})

test('Today keeps one group per plan, with timed steps first and checked steps in place', () => {
  const tasks = { ...goal, window: undefined }
  const weekly = displayGoal(workout, day)
  const groups = dayGroups([tasks, weekly], day)
  assert.deepEqual(
    groups.map(({ goal, done }) => [goal.id, done]),
    [
      ['one', 2],
      ['two', 1],
    ],
  )
  assert.deepEqual(groups[0].steps, [
    { i: 1, time: '09:00' },
    { i: 2, time: '11:30' },
    { i: 0, time: '' },
  ])
  assert.deepEqual(groups[1].steps, [{ i: 0, time: '12:00' }])
  const [finished] = dayGroups([{ ...tasks, done: [true, true, true] }], day)
  assert.equal(finished.done, 3)
  assert.deepEqual(finished.steps, groups[0].steps)
})

test('Today separates identically titled plans and hides steps scheduled for other dates', () => {
  const copy = { ...goal, id: 'copy', scheduled: { 0: second } }
  const groups = dayGroups([goal, copy], second)
  assert.deepEqual(
    groups.map(({ goal, steps }) => [goal.id, steps.map(({ i }) => i)]),
    [
      ['one', [1]],
      ['copy', [1, 0]],
    ],
  )
  assert.deepEqual(
    dayGroups([goal, copy], day).map(({ goal }) => goal.id),
    ['one'],
  )
  assert.deepEqual(dayGroups([goal, copy], '2027-01-09'), [])
})

test('deleting one recurring occurrence preserves future dates, scores only remaining sessions and cancels its alert', () => {
  const result = deleteTask(db, 'two', 0, day, day)
  const raw = result.goals[1]
  assert.deepEqual(raw.history, { [second]: true })
  const display = displayGoal(raw, day)
  assert.deepEqual(tasksOn(display, day), [])
  assert.deepEqual(score(display), { count: 1, total: 1 })
  assert.equal(rewards([raw]).xp, 35)
  assert.deepEqual(tasksOn(displayGoal(raw, '2027-01-11'), '2027-01-11'), [0])
  assert.deepEqual(reminderPlan(raw, day).skip, [day, second])
  const empty = deleteTask(result, 'two', 1, second, day).goals[1]
  assert.equal(rewards([empty]).xp, 0)
  assert.deepEqual(score(displayGoal(empty, day)), { count: 0, total: 0 })
})

test('per-date workout time and reminder do not leak into another week', () => {
  const raw = { ...workout, history: {} }
  const display = displayGoal(raw, day)
  const draft = { ...taskDraft(display, 0), time: '14:20' }
  const edited = { ...raw, ...editTask(display, draft) }
  const record = { zone: 'UTC', plans: [reminderPlan(edited, day)] }
  assert.equal(due(record, new Date(day + 'T11:45Z')), undefined)
  assert.equal(due(record, new Date(day + 'T14:05Z')), day + 'T14:20')
  assert.equal(due(record, new Date('2027-01-11T11:45Z')), '2027-01-11T12:00')
  const next = displayGoal(edited, '2027-01-11')
  assert.equal(taskTime(next, 0), '12:00')
  const cleared = { ...raw, ...editTask(display, { ...draft, time: '' }) }
  assert.deepEqual(reminderPlan(cleared, day).skip, [day])
  assert.deepEqual(
    reminderPlan({ ...edited, history: { [day]: true } }, day).skip,
    [day],
  )
})

test('simultaneous unlocks include every badge, with no replay on loads, undo or unchanged achievements', () => {
  const before = rewards([])
  const after = rewards([{ ...goal, done: [true, true, true] }])
  assert.deepEqual(
    newAchievements(before, after).badges.map((b) => b.icon),
    ['Sprout', 'Feather', 'Flag'],
  )
  assert.equal(newAchievements(before, after).gain, 55)
  assert.equal(
    newAchievements(after, rewards([{ ...goal, done: [true, true, true] }])),
    null,
  )
  assert.equal(newAchievements(after, before), null)
  assert.equal(
    newAchievements(before, rewards([{ ...goal, demo: true }])),
    null,
  )
  const level = newAchievements(
    after,
    rewards(Array(2).fill({ ...goal, done: [true, true, true] })),
  )
  assert.equal(level.level, 2)
  assert.deepEqual(level.badges, [])
})
