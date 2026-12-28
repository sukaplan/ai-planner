import test from 'node:test'
import assert from 'node:assert/strict'
import { planningDates } from '../src/lib/planningDates.mjs'
import { stepDay } from '../src/lib/schedule.mjs'

test('historical starts are retained while new tasks start today', () => {
  const result = planningDates('2027-01-03', undefined, '2027-02-01')
  assert.equal(result.startedOn, '2027-01-03')
  assert.equal(result.day, '2027-02-01')
})
test('expired ranges move forward with their duration across month boundaries', () => {
  const result = planningDates('2027-01-01', {kind:'range',day:'2027-01-01',end:'2027-01-04'}, '2027-01-31')
  assert.equal(result.window.end, '2027-02-03')
  for (let i=0;i<4;i++) assert.ok(stepDay({...result,steps:[1,2,3,4]},i)>='2027-01-31')
})
test('ongoing windows keep their end and future plans keep their start', () => {
  const window = {kind:'month',day:'2027-02-01',end:'2027-02-28'}
  assert.equal(planningDates(window.day,window,'2027-02-12').window.end,window.end)
  assert.equal(planningDates(window.day,window,'2027-02-12').day,'2027-02-12')
  assert.deepEqual(planningDates(window.day,window,'2027-01-01').window,window)
})
