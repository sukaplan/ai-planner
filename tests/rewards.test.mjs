import test from 'node:test'
import assert from 'node:assert/strict'
import { preserveWorkoutWeeks, rewards } from '../src/lib/rewards.mjs'
import { displayGoal } from '../src/lib/routine.mjs'

const goal = { steps: [['Open a page'], ['Write one line']] }
const weekly = {
  week: { start: '2027-03-13', days: [5, 0, 3], end: '2027-03-23' },
  steps: [['Walk'], ['Stretch'], ['Walk']],
  history: { '2027-03-13': true, '2027-03-15': true, '2027-03-18': true },
}

test('empty goals and examples do not generate free points or badges', () => {
  const result = rewards([{ steps: [] }, { ...goal, at: 2, demo: true }])
  assert.equal(result.xp, 0)
  assert.equal(result.level, 1)
  assert.equal(result.finished, 0)
  assert.ok(result.badges.every((b) => b.earned === false))
})

test('legacy at is bounded and explicit checkmarks take precedence', () => {
  assert.equal(rewards([{ ...goal, at: 1 }]).xp, 10)
  assert.equal(rewards([{ ...goal, at: 3 }]).xp, 45)
  assert.equal(rewards([{ ...goal, at: 2, done: [false, true] }]).xp, 10)
})

test('undo and redo have no cumulative effect on bonuses or adaptation badges', () => {
  const plan = {
    ...goal,
    done: [false, true],
    adjustments: { 0: { action: 'Open a notebook' } },
  }
  const start = rewards([plan])
  plan.done[0] = true
  const completed = rewards([plan])
  assert.equal(completed.xp, 45)
  assert.ok(completed.badges.find((badge) => badge.icon === 'Feather').earned)
  plan.done[0] = false
  assert.deepEqual(rewards([plan]), start)
  plan.done[0] = true
  assert.deepEqual(rewards([plan]), completed)
})

test('the weekly bonus uses anchored cycles across DST and survives navigation', () => {
  const result = rewards([weekly])
  assert.equal(result.xp, 55)
  assert.equal(result.steps, 3)
  assert.equal(result.finished, 1)
  for (const day of ['2027-03-13', '2027-03-20', '2027-04-10']) {
    assert.deepEqual(rewards([displayGoal(weekly, day)]), result)
  }
  const plan = {
    ...weekly,
    history: { ...weekly.history, '2027-03-20': true, '2027-03-22': false },
  }
  assert.equal(rewards([plan]).xp, 65)
  plan.history['2027-03-22'] = true
  const both = rewards([plan])
  assert.equal(both.xp, 100)
  assert.equal(both.level, 2)
  assert.equal(both.threshold, 100)
  assert.equal(both.into, 0)
  assert.equal(both.finished, 2)
  delete plan.history['2027-03-13']
  assert.equal(rewards([plan]).xp, 65)
  plan.history['2027-03-13'] = true
  assert.deepEqual(rewards([plan]), both)
})

test('edited dates retain individual session credit without phantom cycle bonuses', () => {
  const plan = { ...weekly, week: { ...weekly.week, start: '2027-03-20' } }
  assert.equal(rewards([plan]).xp, 30)
})

function edit(plan, days, now) {
  const week = { ...plan.week, days }
  return { ...plan, week, pastWeeks: preserveWorkoutWeeks(plan, week, now) }
}

test('routine edits preserve previous targets and score new weeks independently', () => {
  const plan = edit(weekly, [6, 1], '2027-03-20')
  assert.deepEqual(rewards([plan]), rewards([weekly]))
  plan.history = { ...weekly.history, '2027-03-21': true, '2027-03-23': true }
  assert.equal(rewards([plan]).xp, 100)
  const editedAgain = edit(plan, [5], '2027-03-28')
  assert.equal(rewards([editedAgain]).xp, 100)
  delete editedAgain.history['2027-03-15']
  assert.equal(rewards([editedAgain]).xp, 65)
  editedAgain.history['2027-03-15'] = true
  assert.equal(rewards([editedAgain]).xp, 100)
})

test('reducing a weekly target does not complete an unfinished prior week', () => {
  const partial = { ...weekly, history: { '2027-03-13': true } }
  const plan = edit(partial, [5], '2027-03-22')
  assert.equal(rewards([plan]).xp, 10)
  assert.equal(edit(plan, [6], '2027-03-22').pastWeeks.length, 1)
  assert.equal(
    edit(weekly, weekly.week.days, '2027-03-21').pastWeeks,
    undefined,
  )
})

test('an earned weekly bonus survives a same-week edit without double counting', () => {
  const plan = edit(weekly, [6], '2027-03-18')
  assert.equal(rewards([plan]).xp, 55)
  plan.history = { ...weekly.history, '2027-03-14': true }
  assert.equal(rewards([plan]).xp, 65)
  assert.equal(rewards([plan]).finished, 1)
})

test('milestones combine goals and routines without requiring consecutive dates', () => {
  const plan = {
    ...weekly,
    adjustments: { '2027-03-13': { action: 'A shorter walk' } },
  }
  const result = rewards([
    plan,
    { ...goal, at: 2 },
    { ...goal, at: 2 },
    { steps: [1, 2, 3, 4], at: 3 },
  ])
  assert.equal(result.finished, 3)
  assert.equal(result.steps, 10)
  assert.equal(result.xp, 175)
  assert.equal(result.level, 2)
  assert.equal(result.into, 75)
  assert.ok(result.badges.every((b) => b.earned === true))
})
