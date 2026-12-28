import test from 'node:test'
import assert from 'node:assert/strict'
import { planningDates, startRecord } from '../src/lib/planningDates.mjs'
import { stepDay } from '../src/lib/schedule.mjs'
import { contains } from '../src/lib/dates.mjs'

const now = '2028-03-01'
const yesterday = '2028-02-29'
test('a day opened in Calendar is historical even without a date picker draft', () => {
  assert.deepEqual(planningDates(yesterday, null, now), {
    record: { kind: 'day', day: yesterday, end: yesterday },
  })
})
test('fully historical selections preserve their original dates with no scheduling fields', () => {
  for (const window of [
    { kind: 'day', day: yesterday, end: yesterday },
    { kind: 'range', day: '2027-12-30', end: '2028-01-05' },
    { kind: 'month', day: '2028-02-01', end: yesterday },
  ]) {
    const dates = planningDates(now, window, now)
    assert.deepEqual(dates, { record: window })
    assert.ok(contains(dates.record, window.day))
    assert.ok(contains(dates.record, window.end))
    assert.ok(!contains(dates.record, now))
  }
})
test('mixed selections keep elapsed history separate from remaining tasks including an end of today', () => {
  for (const end of [now, '2028-03-08']) {
    const window = { kind: 'range', day: '2028-02-15', end }
    const dates = planningDates(now, window, now)
    assert.equal(dates.startedOn, window.day)
    assert.deepEqual(dates.window, { kind: 'range', day: now, end })
    const goal = { ...dates, id: 'g', title: 'Project', steps: [1, 2, 3, 4] }
    const history = startRecord(goal, now)
    assert.equal(history.day, window.day)
    assert.equal(history.end, yesterday)
    assert.ok(history.started)
    for (let i = 0; i < 4; i++)
      assert.ok(contains(dates.window, stepDay(goal, i)))
  }
})
test('today and future selections keep both endpoints without generating a record', () => {
  for (const window of [
    { kind: 'day', day: now, end: now },
    { kind: 'day', day: '2028-03-02', end: '2028-03-02' },
    { kind: 'range', day: now, end: '2028-03-09' },
    { kind: 'month', day: '2028-04-01', end: '2028-04-30' },
  ]) {
    const dates = planningDates(now, window, now)
    assert.deepEqual(dates, { day: window.day, window })
    assert.equal(startRecord(dates, now), null)
  }
})
