import test from 'node:test'
import assert from 'node:assert/strict'
import {
  arrange,
  displayGoal,
  score,
  countsFor,
  workoutIntent,
} from '../src/lib/routine.mjs'
test('natural language exercise choices', () => {
  assert.ok(workoutIntent('I want to get back to working out'))
  assert.deepEqual(
    countsFor('Strength training 2 times, walking 3 times, 2 yoga sessions'),
    [2, 3, 2],
  )
  assert.deepEqual(
    countsFor('two strength sessions and three walks'),
    [2, 3, 0],
  )
  assert.deepEqual(countsFor('I need four workouts'), [2, 1, 1])
  assert.ok(!workoutIntent('Buy new gym shoes'))
})
test('calendar, office constraints, activity counts and a short planning period', () => {
  const opts = {
    start: '2027-02-15',
    time: '12:00',
    counts: [2, 1, 1],
    office: [0, 2],
    events: [{ day: '2027-02-16', time: '11:45' }],
  }
  const sessions = arrange(opts)
  assert.deepEqual(
    sessions.map((s) => s.day),
    [3, 4, 5, 6],
  )
  assert.deepEqual(sessions.map((s) => s.kind).sort(), [0, 0, 1, 2])
  const seven = arrange({ ...opts, counts: [2, 3, 2] })
  assert.equal(new Set(seven.map((s) => s.day)).size, 7)
  assert.ok(
    seven
      .filter((s) => s.kind === 0)
      .every((s) => !opts.office.includes(s.day)),
  )
  assert.deepEqual(arrange({ ...opts, counts: [1, 0, 0], end: opts.start }), [
    { day: 0, kind: 0 },
  ])
})
test('calendar weeks advance through DST and past completions remain available', () => {
  const a = {
    steps: [[1], [2], [3]],
    week: { start: '2027-03-13', days: [5, 0, 3], end: '2027-03-23' },
    history: { '2027-03-15': true },
  }
  assert.deepEqual(score(displayGoal(a, '2027-03-19')), { count: 1, total: 3 })
  assert.deepEqual(score(displayGoal(a, '2027-03-20')), { count: 0, total: 2 })
  assert.deepEqual(displayGoal(a, '2027-03-20').dates, [
    '2027-03-20',
    '2027-03-22',
    '2027-03-25',
  ])
})
