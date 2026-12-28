import test from 'node:test'
import assert from 'node:assert/strict'
import { tasksOn, stepDay } from '../src/lib/schedule.mjs'
import { displayGoal } from '../src/lib/routine.mjs'
import { preserveWorkoutWeeks, rewards } from '../src/lib/rewards.mjs'

const goal = { day: '2027-01-31', steps: [['Start'], ['Build'], ['Finish']] }
test('quick start gives each step one day, even across month boundaries', () => {
  const daily = { ...goal, window: { kind: 'range', end: '2027-02-02' } }
  assert.deepEqual(tasksOn(daily, '2027-01-31'), [0])
  assert.deepEqual(tasksOn(daily, '2027-02-01'), [1])
  assert.deepEqual(tasksOn(daily, '2027-02-02'), [2])
  assert.deepEqual(tasksOn(daily, '2027-02-03'), [])
})
test('a day-specific plan stays on its date, and a restart moves only one task', () => {
  assert.deepEqual(tasksOn(goal, goal.day), [0, 1, 2])
  assert.deepEqual(tasksOn(goal, '2027-02-01'), [])
  const resumed = { ...goal, scheduled: { 1: '2027-02-10' } }
  assert.deepEqual(tasksOn(resumed, goal.day), [0, 2])
  assert.deepEqual(tasksOn(resumed, '2027-02-10'), [1])
})
test('a long plan uses weekly spacing while a short one fits the chosen range', () => {
  const month = {
    ...goal,
    day: '2028-02-01',
    window: { kind: 'month', end: '2028-02-29' },
  }
  assert.equal(stepDay(month, 2), '2028-02-15')
  const short = { ...goal, window: { kind: 'range', end: '2027-02-01' } }
  assert.deepEqual(tasksOn(short, goal.day), [0, 1])
  assert.deepEqual(tasksOn(short, '2027-02-01'), [2])
})
test('rescheduling a workout keeps the completed days, action, and time visible in history', () => {
  const first = {
    week: { start: '2027-02-01', days: [0], kinds: [1], time: '12:00' },
    steps: [['Walk']],
    history: { '2027-02-01': true },
  }
  const week = { ...first.week, days: [1], kinds: [0], time: '09:00' }
  const changed = {
    ...first,
    week,
    steps: [['Strength']],
    pastWeeks: preserveWorkoutWeeks(first, week, '2027-02-08'),
  }
  const previous = displayGoal(changed, '2027-02-01')
  assert.deepEqual(tasksOn(previous, '2027-02-01'), [0])
  assert.equal(previous.steps[0][0], 'Walk')
  assert.equal(previous.done[0], true)
  assert.equal(previous.week.time, '12:00')
  assert.equal(rewards([changed]).xp, 35)
  assert.deepEqual(
    tasksOn(displayGoal(changed, '2027-02-08'), '2027-02-08'),
    [],
  )
  const next = displayGoal(changed, '2027-02-09')
  assert.deepEqual(tasksOn(next, '2027-02-09'), [0])
  assert.equal(next.steps[0][0], 'Strength')
})
