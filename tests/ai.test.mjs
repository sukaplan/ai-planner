import test from 'node:test'
import assert from 'node:assert/strict'
import { upgradePractice, replaceable, aiMessage } from '../src/services/ai.mjs'
import { tiny } from '../src/lib/planner.mjs'
import { rewards } from '../src/lib/rewards.mjs'
const day = '2026-12-28'
function old(title, actions) {
  return {
    id: 'a',
    day,
    title,
    steps: actions.map((s, i) => [s, i === 0 ? 5 : 10, tiny(s)]),
    window: { day, end: '2026-12-31', kind: 'range' },
    done: actions.map(() => false),
  }
}
const language = old('Learn a language', [
  'Choose a situation you want to practice',
  'Find three useful phrases',
  'Say each phrase aloud',
  'Try recalling them tomorrow',
])
const lego = old('Start a new lego hobby', [
  'Start with five minutes on “Start a new lego hobby”',
  'Identify one thing left to do',
  'Finish that part and review your progress',
])
test('replaces untouched generic LEGO rows, without moving the goal or sending it', () => {
  const upgraded = upgradePractice(lego)
  assert.match(upgraded.steps[0][0], /LEGO house/)
  assert.equal(upgraded.window, lego.window)
  assert.equal(upgraded.id, lego.id)
  assert.equal(upgraded.offerAI, true)
  assert.equal(upgradePractice(upgraded), upgraded)
})
test('legacy language sessions keep recorded work, XP and any adaptations', () => {
  const prior = {
    ...language,
    done: [true, false, false, false],
    adjustments: { 3: { action: 'My own version' } },
  }
  const after = upgradePractice(prior)
  assert.deepEqual(rewards([prior]), rewards([after]))
  assert.deepEqual(after.steps[0], prior.steps[0])
  assert.deepEqual(after.steps[3], prior.steps[3])
  assert.match(after.steps[1][0], /Introduce yourself/)
  assert.deepEqual(replaceable(after), [1, 2])
})
test('custom edits, AI-generated goals and completed plans are left alone', () => {
  for (const plan of [
    { ...lego, ai: true },
    { ...lego, done: [true, true, true] },
    {
      ...language,
      steps: [...language.steps.slice(0, 3), ['Custom', 12, 'Try']],
    },
  ]) {
    assert.equal(upgradePractice(plan), plan)
  }
})
test('quota, throttling and a missing key are distinct', () => {
  assert.match(aiMessage('insufficient-quota'), /billing/)
  assert.match(aiMessage('unavailable'), /key/)
  assert.match(aiMessage('provider-limit'), /rate/)
})
