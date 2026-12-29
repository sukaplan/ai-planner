import test from 'node:test'
import assert from 'node:assert/strict'
import { localPlan } from '../src/lib/planner.mjs'
import { repeatingWeek } from '../src/lib/repeating.mjs'
import { displayGoal } from '../src/lib/routine.mjs'
import { tasksOn } from '../src/lib/schedule.mjs'
import { shift } from '../src/lib/planner.mjs'

test('four reading sessions keep the requested minimum and recur across month boundaries', () => {
  const plan = localPlan('Read for at least 15 mins, 4 times a week minimum')
  assert.equal(plan.steps.length, 4)
  assert.ok(
    plan.steps.every(
      ([action, minutes]) =>
        /Read for at least 15/.test(action) && minutes === 15,
    ),
  )
  const week = repeatingWeek('2026-12-29', 4)
  const goal = { ...plan, week, history: { '2026-12-29': true } }
  for (const monday of ['2026-12-28', '2027-01-04']) {
    const rows = Array.from({ length: 7 }, (_, i) => shift(monday, i)).flatMap(
      (day) => tasksOn(displayGoal(goal, day), day),
    )
    assert.equal(rows.length, 4)
  }
  assert.equal(displayGoal(goal, '2027-01-05').done.filter(Boolean).length, 0)
})
test('word counts, seven sessions, and short first weeks preserve distinct days', () => {
  assert.equal(
    localPlan('Practice piano for 20 minutes four times per week').steps.length,
    4,
  )
  const week = repeatingWeek('2027-01-31', 7)
  assert.equal(week.start, '2027-02-01')
  assert.equal(new Set(week.days).size, 7)
  assert.equal(localPlan('Read a book').repeat, undefined)
})
