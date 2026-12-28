import test from 'node:test'
import assert from 'node:assert/strict'
import { exercises } from '../src/features/support/exercises.mjs'
import { supportMode, support } from '../src/lib/planner.mjs'

test('capture recognizes personal requests for each guide', () => {
  const examples = {
    stuck: ['I can’t get started', "I don't know where to begin"],
    restart: ['I fell behind', 'Help me restart'],
    break: [
      'I picked my skin',
      'I keep checking my phone',
      "I can't stop scrolling",
    ],
    rumination: [
      'I’m overthinking it',
      'My mind is racing',
      'I feel so unlucky',
    ],
    energy: ['I’m too tired to work out', 'I have no energy'],
    overwhelm: ['I feel overwhelmed', 'I have too much to do'],
    focus: ['I can’t focus', 'I keep losing focus'],
    motivation: ['I lost my motivation', 'I’m not motivated'],
  }
  for (const [mode, messages] of Object.entries(examples)) {
    for (const message of messages) {
      assert.equal(supportMode(message), mode, message)
      assert.equal(support(message), true)
    }
  }
})

test('goals and appointments containing help topics stay in the planner', () => {
  for (const message of [
    'I want to improve my focus',
    'Buy a spiral notebook',
    'Research skin picking',
    'Plan a low energy workout',
    'Switch off the lights at 9',
    'I feel like learning French',
    'Group call about motivation at midday',
    'I want to get back to applying for jobs in Germany',
  ]) {
    assert.equal(supportMode(message), '', message)
    assert.equal(support(message), false)
  }
})

test('every guide can also be opened by typing its label', () => {
  for (const [key, guide] of Object.entries(exercises)) {
    assert.equal(supportMode(guide.label), key, guide.label)
  }
})
